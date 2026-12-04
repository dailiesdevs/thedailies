#if os(iOS)
import SwiftUI
import Contacts
import CryptoKit

/// "Add friends" for a new player (the intro's Add friends first, the first-score moment): find
/// who they know that already plays, else go straight to sharing the invite link, with no stop on
/// the Friends tab in between.
///
/// With the player's permission, each contact's email is turned into a SHA-256 on the phone
/// (trimmed, lowercased) and sent to the server, which answers with the players whose confirmed
/// email matches (server/friends.js /match). Nothing about the contacts is kept, here or there.
@MainActor
@Observable
final class FindFriends {
    static let shared = FindFriends()
    var matches: [ContactMatch] = []
    var showing = false
    private(set) var searching = false

    func start() {
        guard !searching else { return }
        searching = true
        Task {
            defer { searching = false }
            let found = await lookUp()
            // people they can still add (or accept); friends already on the board don't count
            let useful = found.filter { $0.status != "friends" }
            if useful.isEmpty {
                Sharing.shareInvite()
            } else {
                matches = useful
                Haptic.success()
                showing = true
            }
        }
    }

    /// Players among the contacts, or none when access is refused or anything fails (then the
    /// invite link is the way, which is fine).
    private func lookUp() async -> [ContactMatch] {
        let store = CNContactStore()
        switch CNContactStore.authorizationStatus(for: .contacts) {
        case .notDetermined:
            guard (try? await store.requestAccess(for: .contacts)) == true else { return [] }
        case .denied, .restricted:
            return []
        default:
            break // authorized or limited: whatever the player chose to share
        }
        let hashes = await Task.detached(priority: .userInitiated) { () -> [String] in
            var out = Set<String>()
            let request = CNContactFetchRequest(keysToFetch: [CNContactEmailAddressesKey as CNKeyDescriptor])
            try? store.enumerateContacts(with: request) { contact, _ in
                for email in contact.emailAddresses {
                    let normal = (email.value as String).trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                    guard normal.contains("@") else { continue }
                    out.insert(SHA256.hash(data: Data(normal.utf8)).map { String(format: "%02x", $0) }.joined())
                }
            }
            return Array(out.prefix(5000))
        }.value
        guard !hashes.isEmpty else { return [] }
        return (try? await DailiesAPI.shared.matchContacts(hashes: hashes)) ?? []
    }

    func add(_ match: ContactMatch) async {
        do {
            let (accepted, _) = try await DailiesAPI.shared.requestFriend(username: match.username)
            if let i = matches.firstIndex(where: { $0.id == match.id }) {
                matches[i].status = accepted ? "friends" : "sent"
            }
            Haptic.tap(.medium)
            await FriendsModel.shared.load()
        } catch let error as DailiesError {
            SubmissionQueue.shared.show(.err, error.message)
        } catch {}
    }
}

/// The players found in the contacts, each with Add, and Invite others for everyone else.
struct FindFriendsSheet: View {
    @State private var model = FindFriends.shared
    @Environment(\.dismiss) private var dismiss
    @State private var busy: Int?

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(model.matches) { match in
                        HStack(spacing: 12) {
                            Text(String(match.username.prefix(1)).uppercased())
                                .font(.brand(.headline, .heavy))
                                .foregroundStyle(Color.onAccent)
                                .frame(width: 40, height: 40)
                                .background(Color.sun, in: Circle())
                                .overlay(Circle().stroke(Color.ink, lineWidth: 2))
                            Text(match.username).font(.brand(.headline, .bold)).foregroundStyle(Color.ink).oneLine()
                            Spacer(minLength: 8)
                            switch match.status {
                            case "friends":
                                Text("Friends ✓").font(.brand(.subheadline, .bold)).foregroundStyle(.secondary).fixedSize()
                            case "sent":
                                Text("Requested").font(.brand(.subheadline, .bold)).foregroundStyle(.secondary).fixedSize()
                            default:
                                SmallButton(title: match.status == "received" ? "Accept" : "Add", icon: "user-plus", primary: true) {
                                    busy = match.id
                                    Task { await model.add(match); busy = nil }
                                }
                                .disabled(busy == match.id)
                            }
                        }
                        .padding(.vertical, 4)
                        .listRowBackground(Color.surface)
                    }
                } header: {
                    Text("\(model.matches.count) \(model.matches.count == 1 ? "person you know is" : "people you know are") already playing")
                        .font(.brand(.subheadline, .bold))
                        .oneLine()
                }
                Section {
                    Button {
                        Haptic.tap(.medium)
                        dismiss()
                        // after the sheet has gone, so the share sheet has somewhere to show
                        Task { try? await Task.sleep(for: .milliseconds(450)); Sharing.shareInvite() }
                    } label: {
                        Label("Invite others", hero: "arrow-up-on-square", size: 18)
                            .font(.brand(.headline, .heavy))
                            .foregroundStyle(Color.onAccent)
                            .frame(maxWidth: .infinity, minHeight: 50)
                    }
                    .buttonStyle(.pressIn(.sun, weight: 2.5, shadow: 4))
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets())
                } footer: {
                    Text("Found from emails in your contacts that match a player’s confirmed email. Your contacts aren’t saved.")
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .navigationTitle("Friends on The Dailies")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .tint(Color.ink)
        .presentationDetents([.medium, .large])
    }
}
#endif
