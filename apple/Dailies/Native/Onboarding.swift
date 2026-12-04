#if os(iOS) // the Mac app shows the website instead (MacRootView)
import SwiftUI
import Observation

/// Invite links (www.thedailies.lol/?add=username) opened in the app, through Associated Domains
/// or the website's Smart App Banner. Held until someone is signed in (a new player may sign up
/// first), then AppTabs sends the friend request and opens Friends.
@MainActor
@Observable
final class InviteLink {
    static let shared = InviteLink()
    private static let key = "dailies.pendingInvite"

    var pending: String? = UserDefaults.standard.string(forKey: key) {
        didSet { UserDefaults.standard.set(pending, forKey: Self.key) }
    }
    /// The `s` token when the link was a shared score (we become friends at once, then the game's board).
    var pendingShare: String? = UserDefaults.standard.string(forKey: key + ".share") {
        didSet { UserDefaults.standard.set(pendingShare, forKey: Self.key + ".share") }
    }

    /// Returns true when the URL was an invite.
    @discardableResult
    func receive(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased(), host.hasSuffix("thedailies.lol") || host == Server.current.baseURL.host,
              let name = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "add" })?.value?
                .lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "@ ")),
              name.range(of: "^[a-z0-9_]{2,20}$", options: .regularExpression) != nil else { return false }
        pendingShare = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "s" })?.value
        pending = name
        return true
    }
}

/// Whether to show onboarding: once per account on this device, for accounts made in the last
/// couple of days (people who've played for a while don't need it); "How it works" on the profile
/// replays it any time.
@MainActor
@Observable
final class OnboardingState {
    static let shared = OnboardingState()
    var showing = false

    private func key(_ username: String) -> String { "dailies.onboarded.\(username)" }

    func checkAfterSignIn(_ username: String) async {
        #if DEBUG
        // -dailiesOnboarding <page>: show it (at that page) every launch, to check it
        if UserDefaults.standard.object(forKey: "dailiesOnboarding") != nil { showing = true; return }
        #endif
        guard !UserDefaults.standard.bool(forKey: key(username)) else { return }
        guard let iso = try? await DailiesAPI.shared.profileCreatedAt(), let joined = Self.date(iso) else { return }
        UserDefaults.standard.set(true, forKey: key(username)) // once, whatever happens next
        if Date().timeIntervalSince(joined) < 2 * 86400 { showing = true }
    }

    private static func date(_ iso: String) -> Date? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f.date(from: iso) ?? ISO8601DateFormatter().date(from: iso)
    }
}

/// Three pages for new players: what The Dailies is, how a score gets in (the step people miss),
/// and friends. Skip any time.
struct OnboardingView: View {
    /// The intro's ending: play the first game (Wordle, see TodayModel.starterGame), or find friends
    var playFirst: () -> Void
    var findFriends: () -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    #if DEBUG
    @State private var page = UserDefaults.standard.integer(forKey: "dailiesOnboarding")
    #else
    @State private var page = 0
    #endif
    private let pages = 3

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Spacer()
                Button("Skip") { Haptic.tap(); dismiss() }
                    .font(.brand(.subheadline, .bold))
                    .foregroundStyle(.secondary)
                    .frame(minWidth: 44, minHeight: 44)
                    .opacity(page < pages - 1 ? 1 : 0)
            }
            .padding(.horizontal, 16)

            TabView(selection: $page) {
                OnboardPage(title: "All your daily games",
                            text: "Wordle, Connections, Queens, geography games and more. Play them right here.") { gamesArt }
                    .tag(0)
                OnboardPage(title: "Just play",
                            text: "Play a game here and your score saves itself when you finish. It lands on the board with your friends'.") { pasteArt }
                    .tag(1)
                OnboardPage(title: "Beat your friends",
                            text: "Every score earns up to 100 points. The most points across the day takes the crown.") { crownArt }
                    .tag(2)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .animation(reduceMotion ? nil : .snappy, value: page)

            dots.padding(.bottom, 18)

            VStack(spacing: 10) {
                Button {
                    Haptic.tap(.medium)
                    if page < pages - 1 {
                        withAnimation(reduceMotion ? nil : .snappy) { page += 1 }
                    } else {
                        dismiss()
                        playFirst()
                    }
                } label: {
                    Text(page < pages - 1 ? "Next" : TodayModel.shared.starterGame.map { "Play \($0.name)" } ?? "Start playing")
                        .font(.brand(.headline, .heavy))
                        .foregroundStyle(Color.onAccent)
                        .frame(maxWidth: .infinity, minHeight: 52)
                }
                .buttonStyle(.pressIn(.sun, weight: 2.5, shadow: 4))
                if page == pages - 1 {
                    Button {
                        Haptic.tap()
                        dismiss()
                        findFriends()
                    } label: {
                        Label("Add friends first", hero: "user-plus", size: 18)
                            .font(.brand(.subheadline, .heavy))
                            .foregroundStyle(Color.ink)
                            .frame(maxWidth: .infinity, minHeight: 48)
                    }
                    .buttonStyle(.pressIn(.surface, weight: 2, shadow: 3))
                    .transition(.opacity)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 24)
            .animation(reduceMotion ? nil : .snappy, value: page)
        }
        .background(Color.canvas.ignoresSafeArea())
        .sensoryFeedback(.selection, trigger: page)
    }

    private var dots: some View {
        HStack(spacing: 8) {
            ForEach(0..<pages, id: \.self) { i in
                Capsule()
                    .fill(i == page ? Color.ink : Color.ink.opacity(0.2))
                    .frame(width: i == page ? 22 : 8, height: 8)
            }
        }
        .animation(reduceMotion ? nil : .snappy, value: page)
        .accessibilityElement()
        .accessibilityLabel("Page \(page + 1) of \(pages)")
    }

    // MARK: pictures, drawn in the app's own style

    private var gamesArt: some View {
        let games = Array(TodayModel.shared.games.prefix(6))
        return LazyVGrid(columns: Array(repeating: GridItem(.fixed(64), spacing: 14), count: 3), spacing: 14) {
            ForEach(games) { GameAvatar(game: $0, size: 64) }
        }
        .padding(20)
        .chunkyCard(.surface)
    }

    private var pasteArt: some View {
        VStack(spacing: 12) {
            ForEach(Array(["Open today's puzzle", "Play it", "It's on the board"].enumerated()), id: \.offset) { i, step in
                HStack(spacing: 12) {
                    Text("\(i + 1)")
                        .font(.brand(.subheadline, .heavy))
                        .foregroundStyle(Color.onAccent)
                        .frame(width: 30, height: 30)
                        .background(Circle().fill(Color.sun))
                        .overlay(Circle().strokeBorder(Color.onAccent, lineWidth: 2))
                    Text(step).font(.brand(.headline, .bold)).foregroundStyle(Color.ink).oneLine()
                }
            }
            // the banner a saved score shows
            HStack(spacing: 8) {
                Text("🟩 Wordle 3/6 saved").font(.brand(.subheadline, .heavy)).oneLine()
                HeroIcon("check", size: 18)
            }
            .foregroundStyle(Color.ink)
            .padding(12)
            .frame(maxWidth: .infinity)
            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.positive))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.ink, lineWidth: 2))
        }
        .padding(20)
        .chunkyCard(.surface)
    }

    private var crownArt: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Daily crown", hero: "trophy", filled: true, size: 18).font(.brand(.headline, .heavy)).oneLine()
            ForEach(Array([("you", 248), ("alex", 231), ("maya", 190)].enumerated()), id: \.offset) { i, row in
                HStack(spacing: 8) {
                    RankBadge(rank: i + 1, onAccent: true, size: 24)
                    Text(row.0).font(.brand(.subheadline, i == 0 ? .heavy : .semibold)).oneLine()
                    Text("\(row.1) pts").font(.brand(.subheadline, .heavy)).fixedSize()
                }
                .padding(.horizontal, 8).padding(.vertical, 4)
                .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(i == 0 ? Color.white.opacity(0.85) : .clear))
            }
        }
        .foregroundStyle(Color.onAccent)
        .padding(16)
        .frame(width: 280)
        .chunkyCard(.sun)
    }
}

private struct OnboardPage<Art: View>: View {
    let title: String
    let text: String
    @ViewBuilder var art: Art
    @State private var shown = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(spacing: 28) {
            Spacer(minLength: 0)
            art
                .scaleEffect(shown || reduceMotion ? 1 : 0.85)
                .opacity(shown ? 1 : 0)
            VStack(spacing: 10) {
                Text(title).font(.brand(.title2, .heavy)).foregroundStyle(Color.ink).oneLine(.center)
                // a full sentence: this wraps, like an empty state's message
                Text(text)
                    .font(.body)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: 320)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 24)
        .onAppear { withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.5, bounce: 0.35)) { shown = true } }
    }
}

/// A player's first score ever: their score and points with a little burst of squares, then
/// friends (onboarding research: ask for friends after the first win, not before). Drawn over the
/// app (RootView), not as a sheet, so it can't be lost to another sheet that's still closing (Add
/// score's), and only once the game window has closed.
struct FirstScoreView: View {
    let score: SubmissionResult
    var close: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false

    var body: some View {
        ZStack {
            Color.black.opacity(shown ? 0.35 : 0).ignoresSafeArea()
                .onTapGesture { finish() }
            VStack(spacing: 16) {
                ZStack {
                    if !reduceMotion { Burst(go: shown) }
                    Text(score.emoji)
                        .font(.system(size: 60))
                        .scaleEffect(shown || reduceMotion ? 1 : 0.3)
                }
                .frame(height: 100)
                VStack(spacing: 10) {
                    Text("Your first score is in!").font(.brand(.title2, .heavy)).foregroundStyle(Color.ink).oneLine(.center)
                    HStack(spacing: 8) {
                        Text("\(score.gameName) \(score.display)").font(.brand(.headline, .bold)).foregroundStyle(Color.ink).oneLine()
                        if let points = score.points {
                            Text("+\(points) pts")
                                .font(.brand(.subheadline, .heavy))
                                .foregroundStyle(Color.onAccent)
                                .padding(.horizontal, 10).padding(.vertical, 4)
                                .background(Color.sun, in: Capsule())
                                .overlay(Capsule().stroke(Color.ink, lineWidth: 2))
                                .fixedSize()
                        }
                    }
                    Text("You\u{2019}re on today\u{2019}s board. Play more games to go for the crown, and bring friends so there\u{2019}s someone to beat.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
                VStack(spacing: 10) {
                    Button {
                        Haptic.tap(.medium)
                        finish()
                        Task { try? await Task.sleep(for: .milliseconds(350)); FindFriends.shared.start() }
                    } label: {
                        Label("Find friends", hero: "user-plus", size: 18)
                            .font(.brand(.headline, .heavy))
                            .foregroundStyle(Color.onAccent)
                            .frame(maxWidth: .infinity, minHeight: 50)
                    }
                    .buttonStyle(.pressIn(.sun, weight: 2.5, shadow: 4))
                    Button {
                        Haptic.tap()
                        finish()
                    } label: {
                        Text("Keep playing")
                            .font(.brand(.subheadline, .heavy))
                            .foregroundStyle(Color.ink)
                            .frame(maxWidth: .infinity, minHeight: 46)
                    }
                    .buttonStyle(.pressIn(.surface, weight: 2, shadow: 3))
                }
            }
            .padding(22)
            .frame(maxWidth: 380)
            .chunkyCard(.surface)
            .padding(.horizontal, 20)
            .scaleEffect(shown || reduceMotion ? 1 : 0.9)
            .opacity(shown ? 1 : 0)
        }
        .accessibilityAddTraits(.isModal)
        .onAppear {
            Haptic.success()
            withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.5, bounce: 0.4)) { shown = true }
        }
    }

    private func finish() {
        withAnimation(.easeOut(duration: 0.2)) { shown = false }
        Task { try? await Task.sleep(for: .milliseconds(220)); close() }
    }
}

/// Game squares bursting out from the middle and fading
private struct Burst: View {
    let go: Bool
    private let bits = ["🟩", "🟨", "🟪", "🟦", "⭐", "🟩", "🟨", "🟪", "🟦", "⭐"]
    var body: some View {
        ZStack {
            ForEach(bits.indices, id: \.self) { i in
                let angle = Double(i) / Double(bits.count) * 2 * .pi
                Text(bits[i])
                    .font(.system(size: 18))
                    .offset(x: go ? cos(angle) * 110 : 0, y: go ? sin(angle) * 70 : 0)
                    .opacity(go ? 0 : 1)
                    .animation(.easeOut(duration: 1.1).delay(0.1), value: go)
            }
        }
        .accessibilityHidden(true)
    }
}
#endif
