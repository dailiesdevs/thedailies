import XCTest

/// A new player from start to finish: the sign-up form, the intro, Play Wordle, the first score, every tab.
/// Needs the local dev server (npm run dev). Makes a new local account each run. Screenshots go to
/// $SMOKE_DIR (pass TEST_RUNNER_SMOKE_DIR=<folder> to xcodebuild) as well as the test result.
final class OnboardingSmokeTests: XCTestCase {
    private var app: XCUIApplication!
    private var step = 0

    override func setUp() {
        continueAfterFailure = true
        app = XCUIApplication()
        app.launchArguments = ["-dailiesServer", "local", "-dailiesSignOut", "YES", "-dailiesScreenshots", "YES"]
        // the notification question, whenever it comes
        addUIInterruptionMonitor(withDescription: "alerts") { alert in
            for label in ["Allow", "OK", "Don’t Allow"] where alert.buttons[label].exists {
                alert.buttons[label].tap()
                return true
            }
            return false
        }
    }

    private func shot(_ name: String) {
        step += 1
        let image = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: image)
        attachment.name = String(format: "%02d-%@", step, name)
        attachment.lifetime = .keepAlways
        add(attachment)
        if let dir = ProcessInfo.processInfo.environment["SMOKE_DIR"] {
            try? image.pngRepresentation.write(to: URL(fileURLWithPath: dir).appendingPathComponent("\(attachment.name!).png"))
        }
    }

    private func springboardAllow() {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for label in ["Allow", "OK"] where springboard.buttons[label].waitForExistence(timeout: 1) {
            springboard.buttons[label].tap()
        }
    }

    /// A new account straight from the local server, as Create account would make it
    private func register(_ name: String, _ password: String) {
        var req = URLRequest(url: URL(string: "http://localhost:3001/api/auth/register")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try! JSONSerialization.data(withJSONObject: ["username": name, "password": password])
        let done = expectation(description: "register")
        URLSession.shared.dataTask(with: req) { _, res, _ in
            XCTAssertEqual((res as? HTTPURLResponse)?.statusCode, 200, "couldn't make the account")
            done.fulfill()
        }.resume()
        wait(for: [done], timeout: 10)
    }

    func testNewPlayerStartToFinish() {
        // the sign-up form, looked at (the Simulator won't type into a new-password field)
        app.launch()
        XCTAssertTrue(app.staticTexts["Beat your friends"].waitForExistence(timeout: 20), "sign-in screen never showed")
        shot("signin")
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Make an account'")).firstMatch.tap()
        sleep(1)
        shot("signup-form")
        app.terminate()

        let name = "smk\(Int(Date().timeIntervalSince1970) % 1_000_000)"
        let password = "smoke-\(name)-pw"
        register(name, password)
        app.launchArguments = ["-dailiesServer", "local", "-dailiesSignIn", "\(name) \(password)", "-dailiesScreenshots", "YES"]
        app.launch()

        XCTAssertTrue(app.staticTexts["All your daily games"].waitForExistence(timeout: 20), "the intro didn't open after sign-up")
        shot("intro-1")
        app.buttons["Next"].tap()
        XCTAssertTrue(app.staticTexts["Just play"].waitForExistence(timeout: 5))
        shot("intro-2")
        app.buttons["Next"].tap()
        XCTAssertTrue(app.staticTexts["Beat your friends"].waitForExistence(timeout: 5))
        shot("intro-3")

        let play = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Play'")).firstMatch
        XCTAssertTrue(play.exists, "no Play button at the end of the intro")
        play.tap()
        sleep(2)
        springboardAllow()
        sleep(6)
        shot("first-game")
        if app.buttons["Done"].waitForExistence(timeout: 5) { app.buttons["Done"].tap() }
        sleep(1)
        shot("after-done")
        sleep(2)
        springboardAllow()
        shot("today-start-here")

        // the first score, typed (the game can't be played here)
        app.tabBars.buttons["Add score"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Type or paste it instead"].waitForExistence(timeout: 5), "+ didn't open Add score")
        shot("add-score")
        app.buttons["Type or paste it instead"].tap()
        let box = app.textViews["Game result"]
        XCTAssertTrue(box.waitForExistence(timeout: 5))
        box.typeText(Self.wordleToday)
        app.buttons.matching(identifier: "Add score").allElementsBoundByIndex.filter(\.isHittable).last?.tap()
        XCTAssertTrue(app.staticTexts["Your first score is in!"].waitForExistence(timeout: 10), "no first-score moment")
        shot("first-score")
        app.buttons["Keep playing"].tap()
        sleep(1)
        shot("today-after-first")

        for tab in ["Feed", "Friends", "Global"] {
            app.tabBars.buttons[tab].tap()
            sleep(2)
            shot(tab.lowercased())
        }
        app.tabBars.buttons["Today"].tap()
        sleep(1)
        let profile = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'profile' OR label CONTAINS[c] 'account'")).firstMatch
        if profile.waitForExistence(timeout: 3) {
            profile.tap()
            sleep(2)
            shot("profile")
        }
    }

    /// Today's Wordle number (#0 was 2021-06-19), in US Eastern
    static var wordleToday: String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "America/New_York")!
        let start = cal.date(from: DateComponents(year: 2021, month: 6, day: 19))!
        let days = cal.dateComponents([.day], from: start, to: Date()).day!
        return "Wordle \(days) 4/6"
    }
}
