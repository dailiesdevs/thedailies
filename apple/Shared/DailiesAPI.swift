import Foundation

struct SubmissionResult: Decodable, Equatable, Identifiable {
    /// The saved score's id (for Undo); optional so older servers still decode.
    var id: Int? = nil
    let gameId: String
    let gameName: String
    let emoji: String
    let display: String
    let puzzleDate: String
    let verified: Bool
    /// Points it earned (0-100) and whether it's the player's first score ever (the app celebrates
    /// it); optional so older servers still decode.
    var points: Int? = nil
    var first: Bool? = nil

    /// Banner text, e.g. "🌀 Wend 0:15 saved ✓".
    var savedText: String { "\(emoji) \(gameName) \(display) saved ✓" }
}

struct User: Decodable, Equatable {
    let id: Int
    let username: String
}

// MARK: models for the native screens (shapes match server/submissions.js and server/prefs.js)

struct Game: Decodable, Identifiable, Hashable {
    struct Paid: Decodable, Hashable {
        struct Deal: Decodable, Hashable {
            let label: String
            let url: String?
        }
        let what: String
        let deals: [Deal]
    }
    let id: String
    let category: String?
    let name: String
    let emoji: String
    let color: String
    let url: String
    let metricLabel: String
    let better: String
    let manual: Bool?
    let note: String?
    let paid: Paid?
    /// Added lately: also shown in the New group at the top of Today (servers before it say nothing)
    let isNew: Bool?
    /// Picked by an admin: also shown in the Trending group at the top of Today
    let isTrending: Bool?

    var playURL: URL? { URL(string: url) }
    var acceptsManual: Bool { manual ?? false }
}

/// A player found in my contacts. `status`: none, friends, sent (I asked) or received (they asked).
struct ContactMatch: Decodable, Identifiable, Hashable {
    let id: Int
    let username: String
    var status: String
}

/// A group of games on Today (NYT, LinkedIn, Geography, ...), each with its own crown.
struct GameCategory: Decodable, Identifiable, Hashable {
    let id: String
    let name: String
    let symbol: String
}

/// How points are worked out: each game's results worth 100, 50 and 0 points, in words.
struct ScoringTable: Decodable {
    struct Row: Decodable, Identifiable {
        let id: String
        let name: String
        let emoji: String
        let category: String
        let perfect: String
        let par: String
        let zero: String
    }
    let games: [Row]
    let categories: [GameCategory]
}

struct BoardEntry: Decodable, Identifiable, Hashable {
    let userId: Int
    let username: String
    let display: String
    let rank: Int
    let points: Int
    let verified: Bool
    let submissionId: Int
    /// What they pasted (nil for typed-in scores, and from servers that don't send it yet).
    var shareText: String?
    var id: Int { submissionId }
}

struct Board: Decodable {
    struct GameBoard: Decodable {
        let gameId: String
        let entries: [BoardEntry]
    }
    struct CrownEntry: Decodable, Identifiable, Hashable {
        let userId: Int
        let username: String
        let points: Int
        let games: Int
        /// Shared when points and games are both tied (older servers don't send it).
        let rank: Int?
        var id: Int { userId }
    }
    let date: String
    let today: String
    let boards: [GameBoard]
    let crown: [CrownEntry]
    /// Each category's crown from just its games (only categories someone played).
    let categoryCrowns: [String: [CrownEntry]]?
    let circleSize: Int
}

struct Prefs: Codable, Equatable {
    var order: [String] = []
    var favorites: [String] = []
    var categoryOrder: [String] = []
    /// Collapsed groups: category ids, or "favorites".
    var collapsed: [String] = []

    init() {}

    // an older server sends only order and favorites
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        order = try c.decodeIfPresent([String].self, forKey: .order) ?? []
        favorites = try c.decodeIfPresent([String].self, forKey: .favorites) ?? []
        categoryOrder = try c.decodeIfPresent([String].self, forKey: .categoryOrder) ?? []
        collapsed = try c.decodeIfPresent([String].self, forKey: .collapsed) ?? []
    }
}

/// The feed: one card per player per day (server/feed.js).
struct Feed: Decodable {
    struct Kudos: Decodable, Hashable {
        struct Giver: Decodable, Hashable { let userId: Int; let username: String }
        var count: Int
        var givers: [Giver]
        var mine: Bool
    }
    struct Played: Decodable, Identifiable, Hashable {
        let submissionId: Int
        let gameId: String
        let gameName: String
        let emoji: String
        let color: String
        let display: String
        let points: Int
        let verified: Bool
        let pb: Bool
        let createdAt: String
        /// The pasted share text (nil for typed-in scores).
        let rawText: String?
        var id: Int { submissionId }
    }
    struct Card: Decodable, Identifiable, Hashable {
        let userId: Int
        let username: String
        let date: String
        let points: Int
        let streak: Int
        let lastActivity: String
        /// The player chose their highlight (otherwise it's their top-points game).
        let picked: Bool
        let highlightId: Int
        /// The highlight first, then the rest by points.
        let games: [Played]
        var kudos: Kudos
        var id: String { "\(userId)-\(date)" }
    }
    struct Highlight: Decodable, Identifiable, Hashable {
        let userId: Int
        let username: String
        let date: String
        let gameName: String
        let emoji: String
        let display: String
        let pb: Bool
        var id: Int { userId }
        var cardId: String { "\(userId)-\(date)" }
    }
    struct Notice: Decodable, Hashable {
        let date: String
        let usernames: [String]
    }
    let today: String
    var cards: [Card]
    let highlights: [Highlight]
    /// Friends with nothing posted today (older servers don't send it).
    let waiting: [String]?
    let notices: [Notice]
    var nextBefore: String?
}

/// Friends, requests both ways (server/friends.js).
struct FriendList: Decodable {
    struct Person: Decodable, Identifiable, Hashable { let id: Int; let username: String }
    let friends: [Person]
    let incoming: [Person]
    let outgoing: [Person]
}

/// "People you may know": friends of friends, most friends in common first.
struct Suggestion: Decodable, Identifiable, Hashable {
    let id: Int
    let username: String
    let mutualCount: Int
    let mutuals: [String]

    /// "Friends with maya", "Friends with maya and sam", "Friends with maya and 3 more"
    var why: String {
        guard let first = mutuals.first else { return "" }
        if mutualCount == 1 { return "Friends with \(first)" }
        if mutualCount == 2, mutuals.count > 1 { return "Friends with \(first) and \(mutuals[1])" }
        return "Friends with \(first) and \(mutualCount - 1) more"
    }
}

/// My circle's standings over a range (server/submissions.js /stats).
struct Stats: Decodable {
    struct Player: Decodable, Identifiable, Hashable {
        let userId: Int
        let username: String
        let points: Int
        let crowns: Int
        let wins: Int
        let played: Int
        let daysPlayed: Int?
        let streak: Int
        let bestStreak: Int?
        var id: Int { userId }
    }
    struct GameStanding: Decodable, Identifiable, Hashable {
        let userId: Int
        let username: String
        let played: Int
        let wins: Int
        let bestDisplay: String
        let avgDisplay: String
        var id: Int { userId }
    }
    struct GameBoard: Decodable, Identifiable, Hashable {
        let gameId: String
        let better: String
        let entries: [GameStanding]
        var id: String { gameId }
    }
    let overall: [Player]
    let categories: [String: [Player]]?
    let games: [GameBoard]
}

/// Today's crowns across everyone who joined the global board (server/global.js). Anonymous
/// players come with their fun name only; no user ids are sent.
struct GlobalBoard: Decodable {
    struct Row: Decodable, Hashable, Identifiable {
        let rank: Int
        let name: String
        let anonymous: Bool
        let points: Int
        let games: Int
        let me: Bool
        var id: String { "\(rank)-\(name)-\(me)" }
    }
    struct Standings: Decodable, Hashable {
        let top: [Row]
        let mine: Row?
        let total: Int
    }
    struct Category: Decodable, Hashable, Identifiable {
        let id: String
        let name: String
        let top: [Row]
        let mine: Row?
        let total: Int
        var standings: Standings { Standings(top: top, mine: mine, total: total) }
    }
    struct Me: Decodable, Hashable {
        let joined: Bool
        let anonymous: Bool
        let alias: String?
    }
    let today: String
    let members: Int
    let me: Me
    let overall: Standings
    let categories: [Category]
}

enum DailiesError: Error, Equatable {
    case notSignedIn(String)
    case duplicate(String)
    case rejected(String)
    case server(String)
    case network(String)

    /// Server messages are written for users and shown verbatim.
    var message: String {
        switch self {
        case .notSignedIn(let m), .duplicate(let m), .rejected(let m), .server(let m), .network(let m): m
        }
    }
}

/// Native submissions go through URLSession with the device's bearer token, never through
/// a web view (JS is suspended when a view is offscreen or the app is backgrounded).
actor DailiesAPI {
    static let shared = DailiesAPI()

    private let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 15
        config.httpCookieStorage = nil // bearer only; the web view owns the cookie session
        return URLSession(configuration: config)
    }()

    private struct SubmissionBody: Decodable { let submission: SubmissionResult }
    private struct MeBody: Decodable { let user: User }
    private struct ErrorBody: Decodable { let error: String }
    private struct GamesBody: Decodable { let games: [Game]; let categories: [GameCategory]?; let played: Bool? }
    private struct TokenBody: Decodable { let token: String; let id: Int? }

    /// Which app is asking, for Admin › Stats (server/stats.js clientOf)
    static let client: String = {
        #if os(macOS)
        return "mac"
        #else
        return Bundle.main.bundleURL.pathExtension == "appex" ? "share" : "iphone"
        #endif
    }()

    /// `auto`: the app caught and saved it by itself (ResultCatcher), for Admin › Stats
    func submit(text: String, auto: Bool = false) async throws -> SubmissionResult {
        let data = try await send("/api/submissions", method: "POST", json: auto ? ["text": text, "auto": true] : ["text": text])
        return try decode(SubmissionBody.self, data).submission
    }

    func me() async throws -> User {
        try decode(MeBody.self, try await send("/api/auth/me")).user
    }

    func games() async throws -> (games: [Game], categories: [GameCategory]) {
        let (games, categories, _) = try await gamesAndPlayed()
        return (games, categories)
    }

    /// The games, plus whether I've ever saved a score (`nil` from servers before it was sent)
    func gamesAndPlayed() async throws -> (games: [Game], categories: [GameCategory], played: Bool?) {
        let body = try decode(GamesBody.self, try await send("/api/submissions/games"))
        return (body.games, body.categories ?? [], body.played)
    }

    /// Players among my contacts: the SHA-256 of each contact email (server/friends.js /match)
    func matchContacts(hashes: [String]) async throws -> [ContactMatch] {
        struct Body: Decodable { let players: [ContactMatch] }
        return try decode(Body.self, try await send("/api/friends/match", method: "POST", json: ["hashes": hashes])).players
    }

    func scoring() async throws -> ScoringTable {
        try decode(ScoringTable.self, try await send("/api/submissions/scoring"))
    }

    func board(date: String?) async throws -> Board {
        try decode(Board.self, try await send("/api/submissions/board" + (date.map { "?date=\($0)" } ?? "")))
    }

    func prefs() async throws -> Prefs {
        try decode(Prefs.self, try await send("/api/prefs"))
    }

    @discardableResult
    func savePrefs(
        order: [String]? = nil, favorites: [String]? = nil, categoryOrder: [String]? = nil, collapsed: [String]? = nil
    ) async throws -> Prefs {
        var body: [String: Any] = [:]
        if let order { body["order"] = order }
        if let favorites { body["favorites"] = favorites }
        if let categoryOrder { body["categoryOrder"] = categoryOrder }
        if let collapsed { body["collapsed"] = collapsed }
        return try decode(Prefs.self, try await send("/api/prefs", method: "PUT", json: body))
    }

    func submitManual(gameId: String, value: Double) async throws -> SubmissionResult {
        let data = try await send("/api/submissions", method: "POST", json: ["gameId": gameId, "value": value])
        return try decode(SubmissionBody.self, data).submission
    }

    func feed(before: String? = nil) async throws -> Feed {
        try decode(Feed.self, try await send("/api/feed" + (before.map { "?before=\($0)" } ?? "")))
    }

    func unseenKudos() async throws -> Int {
        struct Body: Decodable { let count: Int }
        return try decode(Body.self, try await send("/api/feed/unseen")).count
    }

    func markKudosSeen() async throws {
        _ = try await send("/api/feed/seen", method: "POST")
    }

    func kudos(userId: Int, date: String, give: Bool) async throws {
        _ = try await send("/api/feed/kudos", method: give ? "POST" : "DELETE", json: ["userId": userId, "date": date])
    }

    /// One of today's scores as my highlight, or nil to go back to my top-points game.
    func setHighlight(submissionId: Int?) async throws {
        if let submissionId {
            _ = try await send("/api/feed/highlight", method: "PUT", json: ["submissionId": submissionId])
        } else {
            _ = try await send("/api/feed/highlight", method: "DELETE")
        }
    }

    // MARK: friends

    func friends() async throws -> FriendList {
        try decode(FriendList.self, try await send("/api/friends"))
    }

    /// Sends a request, or accepts theirs if they already asked me (`accepted`). `share` is the
    /// token from a score they shared (/?add=them&s=...), which makes us friends at once.
    func requestFriend(username: String, share: String? = nil) async throws -> (accepted: Bool, user: FriendList.Person) {
        struct Body: Decodable { let accepted: Bool; let user: FriendList.Person }
        var json: [String: Any] = ["username": username]
        if let share { json["share"] = share }
        let body = try decode(Body.self, try await send("/api/friends/request", method: "POST", json: json))
        return (body.accepted, body.user)
    }

    /// The text to share for a score or the crown (server/share.js), link included.
    func shareText(path: String) async throws -> String {
        struct Body: Decodable { let text: String }
        return try decode(Body.self, try await send(path)).text
    }

    /// What a shared link is: a game score ("game", with its gameId) or a crown.
    struct SharePreview: Decodable { let kind: String; let from: String; let gameId: String? }
    func sharePreview(_ token: String) async throws -> SharePreview {
        let safe = token.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? token
        return try decode(SharePreview.self, try await send("/api/share/preview/\(safe)"))
    }

    func respondToFriend(userId: Int, accept: Bool) async throws {
        _ = try await send("/api/friends/respond", method: "POST", json: ["userId": userId, "accept": accept])
    }

    func removeFriend(userId: Int) async throws {
        _ = try await send("/api/friends/\(userId)", method: "DELETE")
    }

    /// Friends of my friends; `via` keeps to one friend's friends.
    func suggestions(via: Int? = nil) async throws -> [Suggestion] {
        struct Body: Decodable { let suggestions: [Suggestion] }
        return try decode(Body.self, try await send("/api/friends/suggestions" + (via.map { "?via=\($0)" } ?? ""))).suggestions
    }

    func dismissSuggestion(userId: Int) async throws {
        _ = try await send("/api/friends/suggestions/dismiss", method: "POST", json: ["userId": userId])
    }

    // MARK: global leaderboard

    func global() async throws -> GlobalBoard {
        try decode(GlobalBoard.self, try await send("/api/global"))
    }

    /// Join, or switch between my username and my fun name.
    func joinGlobal(anonymous: Bool) async throws {
        _ = try await send("/api/global/join", method: "POST", json: ["anonymous": anonymous])
    }

    func leaveGlobal() async throws {
        _ = try await send("/api/global/leave", method: "POST")
    }

    // MARK: profile

    /// When I joined (ISO date-time).
    func profileCreatedAt() async throws -> String? {
        struct Body: Decodable { let createdAt: String? }
        return try decode(Body.self, try await send("/api/auth/profile")).createdAt
    }

    func changePassword(current: String, next: String) async throws {
        _ = try await send("/api/auth/password", method: "POST", json: ["current": current, "next": next])
    }

    /// Deletes the account and everything in it; the password confirms it.
    func deleteAccount(password: String) async throws {
        _ = try await send("/api/auth/account", method: "DELETE", json: ["password": password])
    }

    /// `days` nil for all time.
    func stats(days: Int?) async throws -> Stats {
        try decode(Stats.self, try await send("/api/submissions/stats" + (days.map { "?days=\($0)" } ?? "")))
    }

    func registerPush(token: String, platform: String, env: String) async throws {
        _ = try await send("/api/push/devices", method: "POST", json: ["token": token, "platform": platform, "env": env])
    }

    /// With the token being signed out, since the keychain is about to be cleared.
    func unregisterPush(token: String, using stored: StoredToken) async {
        guard let server = Server(rawValue: stored.server) else { return }
        _ = try? await send("/api/push/devices", method: "DELETE", json: ["token": token], token: stored.token, server: server)
    }

    func deleteSubmission(id: Int) async throws {
        _ = try await send("/api/submissions/\(id)", method: "DELETE")
    }

    /// Native sign-in or sign-up. The site answers with its session cookie; that cookie mints a
    /// device token (kept in the keychain) and is handed back so the web tabs share the session.
    /// Sign-up can carry an email (confirmed afterwards by its link).
    func authenticate(username: String, password: String, register: Bool, email: String? = nil, deviceName: String)
        async throws -> (token: StoredToken, cookie: HTTPCookie?) {
        var body: [String: Any] = ["username": username, "password": password]
        if register, let email, !email.isEmpty { body["email"] = email }
        let result = try await sessionRequest(path: register ? "/api/auth/register" : "/api/auth/login", body: body)
        guard case .signedIn(let user, let cookie) = result else { throw DailiesError.server("Unexpected response from The Dailies.") }
        let token = try await mintToken(username: user.username, cookie: cookie, deviceName: deviceName)
        if register, let email, !email.isEmpty {
            // the confirmation email: a failure here shouldn't undo the new account
            _ = try? await send("/api/auth/email", method: "POST", json: ["email": email], token: token.token)
        }
        return (token, cookie)
    }

    enum AppleResult { case signedIn(StoredToken, HTTPCookie?), needsUsername(suggestion: String) }

    /// Sign in with Apple: a known Apple account signs in; a new one first answers needsUsername,
    /// then call again with the same token and a username.
    func signInWithApple(identityToken: String, code: String?, username: String?, deviceName: String) async throws -> AppleResult {
        var body: [String: Any] = ["identityToken": identityToken]
        if let code { body["code"] = code }
        if let username { body["username"] = username }
        switch try await sessionRequest(path: "/api/auth/apple", body: body) {
        case .needsUsername(let suggestion):
            return .needsUsername(suggestion: suggestion)
        case .signedIn(let user, let cookie):
            return .signedIn(try await mintToken(username: user.username, cookie: cookie, deviceName: deviceName), cookie)
        }
    }

    private enum SessionResult { case signedIn(User, HTTPCookie), needsUsername(String) }

    /// A sign-in style request: no bearer token; the answer sets the site's session cookie.
    private func sessionRequest(path: String, body: [String: Any]) async throws -> SessionResult {
        let url = Server.current.baseURL.appending(path: path)
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(TimeZone.current.identifier, forHTTPHeaderField: "X-Timezone")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await perform(req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let message = (try? JSONDecoder().decode(ErrorBody.self, from: data))?.error
            throw DailiesError.rejected(message ?? "Couldn't sign in.")
        }
        struct Answer: Decodable { let user: User?; let needsUsername: Bool?; let suggestion: String? }
        let answer = try decode(Answer.self, data)
        if answer.needsUsername == true { return .needsUsername(answer.suggestion ?? "") }
        guard let user = answer.user else { throw DailiesError.server("Unexpected response from The Dailies.") }
        let headers = ((response as? HTTPURLResponse)?.allHeaderFields as? [String: String]) ?? [:]
        guard let cookie = HTTPCookie.cookies(withResponseHeaderFields: headers, for: url).first(where: { $0.name == "db_token" }) else {
            throw DailiesError.server("Signed in, but the server didn't start a session.")
        }
        return .signedIn(user, cookie)
    }

    /// Turns a fresh session cookie into this device's own token.
    private func mintToken(username: String, cookie: HTTPCookie, deviceName: String) async throws -> StoredToken {
        let server = Server.current
        var tokenReq = URLRequest(url: server.baseURL.appending(path: "/api/auth/tokens"))
        tokenReq.httpMethod = "POST"
        tokenReq.setValue("application/json", forHTTPHeaderField: "Content-Type")
        tokenReq.setValue("\(cookie.name)=\(cookie.value)", forHTTPHeaderField: "Cookie")
        tokenReq.httpBody = try JSONSerialization.data(withJSONObject: ["name": deviceName])
        let (tokenData, tokenResponse) = try await perform(tokenReq)
        guard (200..<300).contains((tokenResponse as? HTTPURLResponse)?.statusCode ?? 0) else {
            let message = (try? JSONDecoder().decode(ErrorBody.self, from: tokenData))?.error
            throw DailiesError.server(message ?? "Couldn't set up this device.")
        }
        let minted = try decode(TokenBody.self, tokenData)
        return StoredToken(token: minted.token, tokenId: minted.id, username: username, server: server.rawValue)
    }

    // MARK: account recovery (server/account.js)

    struct Recovery: Decodable {
        let emailAvailable: Bool
        let email: String?
        let pendingEmail: String?
        let mustChangePassword: Bool
        let hasPassword: Bool?
        let appleAvailable: Bool?
        let appleLinked: Bool?
    }

    func recovery() async throws -> Recovery {
        try decode(Recovery.self, try await send("/api/auth/recovery"))
    }

    /// Whether email (and so Forgot password by email) works, and whether Sign in with Apple is on.
    func signInOptions() async -> (email: Bool, apple: Bool) {
        struct Mail: Decodable { let emailAvailable: Bool }
        struct Apple: Decodable { let app: Bool? }
        async let mail = try? decode(Mail.self, try await publicGet("/api/auth/email-available"))
        async let apple = try? decode(Apple.self, try await publicGet("/api/auth/apple/config"))
        return (await mail?.emailAvailable ?? false, await apple?.app ?? false)
    }

    /// Emails a reset link if the account has a confirmed email; the answer is the same either way.
    func forgotPassword(login: String) async throws {
        var req = URLRequest(url: Server.current.baseURL.appending(path: "/api/auth/forgot"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: ["login": login])
        let (data, response) = try await perform(req)
        guard (200..<300).contains((response as? HTTPURLResponse)?.statusCode ?? 0) else {
            throw DailiesError.rejected((try? JSONDecoder().decode(ErrorBody.self, from: data))?.error ?? "Try again in a few minutes.")
        }
    }

    func addEmail(_ email: String) async throws {
        _ = try await send("/api/auth/email", method: "POST", json: ["email": email])
    }

    func removeEmail() async throws {
        _ = try await send("/api/auth/email", method: "DELETE")
    }

    func linkApple(identityToken: String, code: String?) async throws {
        var body: [String: Any] = ["identityToken": identityToken]
        if let code { body["code"] = code }
        _ = try await send("/api/auth/apple/link", method: "POST", json: body)
    }

    /// Delete an account that signs in with Apple only: typing the username confirms it.
    func deleteAccount(confirmUsername: String) async throws {
        _ = try await send("/api/auth/account", method: "DELETE", json: ["confirm": confirmUsername])
    }

    private func publicGet(_ path: String) async throws -> Data {
        let (data, response) = try await perform(URLRequest(url: Server.current.baseURL.appending(path: path)))
        guard (200..<300).contains((response as? HTTPURLResponse)?.statusCode ?? 0) else { throw DailiesError.server("") }
        return data
    }

    /// Best-effort revoke of a token that is being replaced or signed out.
    func revoke(_ stored: StoredToken) async {
        guard let id = stored.tokenId, let server = Server(rawValue: stored.server) else { return }
        _ = try? await send("/api/auth/tokens/\(id)", method: "DELETE", token: stored.token, server: server)
    }

    private func currentToken() throws -> String {
        guard let stored = Keychain.load(), stored.server == Server.current.rawValue else {
            throw DailiesError.notSignedIn("Open The Dailies and sign in first.")
        }
        return stored.token
    }

    private func send(
        _ path: String, method: String = "GET", json: [String: Any]? = nil,
        token: String? = nil, server: Server = Server.current
    ) async throws -> Data {
        // appending(path:) would escape a "?", so a query string goes on separately
        let parts = path.split(separator: "?", maxSplits: 1).map(String.init)
        var url = server.baseURL.appending(path: parts[0])
        if parts.count == 2 { url = URL(string: url.absoluteString + "?" + parts[1]) ?? url }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("Bearer \(try token ?? currentToken())", forHTTPHeaderField: "Authorization")
        // the server rolls my day over at my midnight (server/auth.js)
        req.setValue(TimeZone.current.identifier, forHTTPHeaderField: "X-Timezone")
        req.setValue(Self.client, forHTTPHeaderField: "X-Dailies-Client")
        if let json {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: json)
        }

        let (data, response) = try await perform(req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if (200..<300).contains(status) { return data }

        let message = (try? JSONDecoder().decode(ErrorBody.self, from: data))?.error
        switch status {
        case 401: throw DailiesError.notSignedIn(message ?? "Open The Dailies and sign in first.")
        case 409: throw DailiesError.duplicate(message ?? "That score is already saved.")
        case 400: throw DailiesError.rejected(message ?? "That share wasn't recognized.")
        default: throw DailiesError.server(message ?? "Something went wrong on our end (\(status)).")
        }
    }

    /// Until when to go straight to the fallback address, after the main one couldn't be reached.
    private var preferFallbackUntil = Date.distantPast

    /// Sends a request to the main address, or to the fallback when the main one is blocked or
    /// unreachable on this network; after a fallback works it's used first for ten minutes.
    private func perform(_ req: URLRequest) async throws -> (Data, URLResponse) {
        let server = Server.current
        guard let fallback = server.fallbackURL, req.url?.host == server.baseURL.host else {
            return try await send(req)
        }
        let viaFallback = rehost(req, to: fallback)
        if Date() < preferFallbackUntil, let r = try? await session.data(for: viaFallback) { return r }
        do {
            let r = try await session.data(for: req)
            preferFallbackUntil = .distantPast
            return r
        } catch let error as URLError where Self.unreachable.contains(error.code) {
            log.info("main address unreachable (\(error.code.rawValue)); trying the fallback")
            let r = try await send(viaFallback)
            preferFallbackUntil = Date().addingTimeInterval(600)
            return r
        } catch {
            throw DailiesError.network("Couldn't reach The Dailies. Check your connection and try again.")
        }
    }

    private func send(_ req: URLRequest) async throws -> (Data, URLResponse) {
        do {
            return try await session.data(for: req)
        } catch {
            throw DailiesError.network("Couldn't reach The Dailies. Check your connection and try again.")
        }
    }

    /// What a blocked or unreachable address looks like: no DNS answer, a refused or dropped
    /// connection, or a filter's own certificate in the way. Offline isn't on the list.
    private static let unreachable: Set<URLError.Code> = [
        .cannotFindHost, .dnsLookupFailed, .cannotConnectToHost, .timedOut, .networkConnectionLost,
        .secureConnectionFailed, .serverCertificateUntrusted, .serverCertificateHasBadDate,
        .serverCertificateNotYetValid, .serverCertificateHasUnknownRoot, .clientCertificateRejected,
    ]

    private func rehost(_ req: URLRequest, to base: URL) -> URLRequest {
        var copy = req
        if var parts = req.url.flatMap({ URLComponents(url: $0, resolvingAgainstBaseURL: false) }) {
            parts.scheme = base.scheme
            parts.host = base.host
            parts.port = base.port
            copy.url = parts.url
        }
        return copy
    }

    private func decode<T: Decodable>(_ type: T.Type, _ data: Data) throws -> T {
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw DailiesError.server("Unexpected response from The Dailies.")
        }
    }
}
