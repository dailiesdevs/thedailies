#if os(iOS)
import SwiftUI
import UIKit

/// Sharing a score or the day's crown as text (the server writes it, server/share.js: my place,
/// the game's own share and our address), through the share sheet.
@MainActor
enum Sharing {
    static func shareGame(_ gameId: String, date: String? = nil) {
        run { try await DailiesAPI.shared.shareText(path: "/api/share/game/\(gameId)" + (date.map { "?date=\($0)" } ?? "")) }
    }

    static func shareCrown(date: String? = nil) {
        run { try await DailiesAPI.shared.shareText(path: "/api/share/crown" + (date.map { "?date=\($0)" } ?? "")) }
    }

    /// My invite link with a line about it (opening it and signing in sends me a friend request)
    static func shareInvite() {
        guard let me = AppSession.shared.username,
              let url = URL(string: Server.current.baseURL.absoluteString + "/?add=\(me)") else { return }
        present("Play the daily games with me on The Dailies, the leaderboard for Wordle, Connections and more: \(url.absoluteString)")
    }

    private static func run(_ fetch: @escaping () async throws -> String) {
        Task {
            do {
                present(try await fetch())
            } catch let error as DailiesError {
                SubmissionQueue.shared.show(.err, error.message)
            } catch {
                SubmissionQueue.shared.show(.err, "Couldn't share that. Try again.")
            }
        }
    }

    /// The system share sheet over whatever is showing (a game window, a sheet or the tabs).
    private static func present(_ text: String) {
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
                .first(where: { $0.activationState == .foregroundActive }) ?? UIApplication.shared.connectedScenes.first as? UIWindowScene,
              var top = scene.keyWindow?.rootViewController else { return }
        while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
        let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = top.view // iPad
        sheet.popoverPresentationController?.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.maxY - 80, width: 1, height: 1)
        top.present(sheet, animated: true)
    }
}

/// "Share" with the share icon, in the app's small-button style.
struct ShareButton: View {
    var title = "Share"
    var primary = false
    let action: () -> Void

    var body: some View {
        SmallButton(title: title, icon: "arrow-up-on-square", primary: primary, action: action)
            .accessibilityHint("Shares your place and score with The Dailies link")
    }
}
#endif
