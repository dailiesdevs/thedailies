import SwiftUI

struct RootView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var queue = SubmissionQueue.shared
    @State private var session = AppSession.shared
    #if os(iOS)
    @State private var game: GameLaunch?
    #endif
    #if DEBUG
    @State private var showDebug = false
    #endif

    var body: some View {
        ZStack {
            // native screens; the web view only backs the sections that aren't native yet
            #if os(iOS)
            switch session.state {
            case .signedIn:
                AppTabs()
                    // the first score ever, once the game window has closed back to Today
                    .sheet(item: Binding(get: { game == nil ? queue.firstScore : nil },
                                         set: { if $0 == nil { queue.firstScore = nil } })) { score in
                        FirstScoreView(score: score)
                    }
            case .signedOut: SignInView()
            }
            #else
            MacRootView() // the website, its own sign-in page included
            #endif
            BannerOverlay(banner: queue.banner, dismiss: { queue.dismiss($0) }, share: shareScore)
            #if DEBUG
            // -dailiesScreenshots YES hides it for App Store screenshots
            if !UserDefaults.standard.bool(forKey: "dailiesScreenshots") { debugButton }
            #endif
        }
        #if os(macOS)
        .frame(minWidth: 420, minHeight: 560) // narrow enough to sit beside a game; the site lays itself out
        #endif
        .onAppear {
            queue.onSaved = {
                WebController.shared.reloadBoard()
                Task { await TodayModel.shared.reload() }
            }
            Task { await session.verify() }
            WebController.shared.presentGame = { launch in
                #if os(iOS)
                game = launch
                #else
                MacCommands.shared.playing = launch // the game panel over the page
                #endif
            }
            #if DEBUG
            DebugHooks.start()
            #endif
        }
        #if os(iOS)
        // full screen, not a sheet: games like Zip and Strands are played by dragging, and a
        // downward drag would pull a sheet closed. Done is the only way out.
        .fullScreenCover(item: $game) { launch in
            GameBrowserView(launch: launch)
        }
        #endif
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { keepGameSignIns() } // before iOS quits the app
            guard phase == .active else { return }
            Task { await queue.flush() }
            reloadIfExtensionSaved()
            // a new day may have started, or friends posted while the app was away
            if session.username != nil { Task { await TodayModel.shared.reload() } }
        }
        #if os(iOS)
        // midnight with the app open: move Today on to the new day (like the website does)
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in
            if session.username != nil { Task { await TodayModel.shared.reload() } }
        }
        #endif
        #if DEBUG
        .sheet(isPresented: $showDebug) { DebugMenu() }
        #endif
    }

    /// Share on a saved score's banner (iPhone; the Mac's sharing is the website's).
    private var shareScore: ((String) -> Void)? {
        #if os(iOS)
        return { gameId in
            Haptic.tap(.medium)
            Sharing.shareGame(gameId)
        }
        #else
        return nil
        #endif
    }

    /// Saves game sign-ins (GameHosts.keepSignIns) with a little background time to finish in.
    private func keepGameSignIns() {
        #if os(iOS)
        let task = UIApplication.shared.beginBackgroundTask(withName: "keepSignIns")
        Task {
            await GameHosts.keepSignIns()
            UIApplication.shared.endBackgroundTask(task)
        }
        #else
        Task { await GameHosts.keepSignIns() }
        #endif
    }

    /// The share extension writes `lastSubmissionAt` after each save; reload the board when it moves.
    private func reloadIfExtensionSaved() {
        let last = AppGroup.defaults.double(forKey: "lastSubmissionAt")
        let seen = AppGroup.defaults.double(forKey: "lastSubmissionSeen")
        if last > seen {
            AppGroup.defaults.set(last, forKey: "lastSubmissionSeen")
            WebController.shared.reloadBoard()
            Task { await TodayModel.shared.reload() }
        }
    }

    #if DEBUG
    private var debugButton: some View {
        VStack {
            Spacer()
            HStack {
                Spacer()
                Button {
                    showDebug = true
                } label: {
                    Image(systemName: "gearshape.fill")
                        .font(.system(size: 18))
                        .padding(10)
                        .background(.thinMaterial, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Debug menu")
                .padding(.trailing, 16)
                .padding(.bottom, 150) // clear of the tab bar and the paste bar
            }
        }
    }
    #endif
}
