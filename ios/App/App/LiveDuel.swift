import UIKit
import Capacitor
import UserNotifications
#if canImport(ActivityKit)
import ActivityKit
#endif

// Home screen quick actions (long-press the icon) and Live Activity taps arrive in SceneDelegate.
// They wait here until the web page asks for them (takeLink), so a cold start never loses them.
final class AppLinks {
    static var pending: String?   // "find", "duels" or "duel:<code>"
    static func post(_ a: String) {
        pending = a
        NotificationCenter.default.post(name: .fldAppLink, object: a)
    }
}
extension Notification.Name { static let fldAppLink = Notification.Name("fldAppLink") }

// Our plugin "LiveDuel" (used by native.js on the website):
// - setBadge: the red number on the app icon (friend requests + duel challenges not seen yet)
// - setShortcuts / takeLink: home screen quick actions in the app's language
// - laStart / laUpdate / laEnd: the Live Activity of an online duel (Lock Screen + Dynamic Island).
//   With the paid Apple account + Push capability, iOS also gives a push token ("laToken" event) so the server
//   can update the activity while the app is closed. Without it the activity only moves while the app is open.
@objc(LiveDuelPlugin)
public class LiveDuelPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveDuelPlugin"
    public let jsName = "LiveDuel"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setBadge", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setShortcuts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeLink", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "laStart", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "laUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "laEnd", returnType: CAPPluginReturnPromise)
    ]
    private var watched = Set<String>()

    override public func load() {
        NotificationCenter.default.addObserver(forName: .fldAppLink, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("link", data: [:], retainUntilConsumed: true)
        }
    }

    // ---------- app icon badge ----------
    @objc func setBadge(_ call: CAPPluginCall) {
        let n = max(0, call.getInt("n") ?? 0)
        if #available(iOS 16.0, *) {
            UNUserNotificationCenter.current().setBadgeCount(n) { _ in call.resolve() }
        } else {
            DispatchQueue.main.async { UIApplication.shared.applicationIconBadgeNumber = n; call.resolve() }
        }
    }

    // ---------- quick actions ----------
    @objc func setShortcuts(_ call: CAPPluginCall) {
        let items = (call.getArray("items", JSObject.self) ?? []).compactMap { o -> UIApplicationShortcutItem? in
            guard let type = o["type"] as? String, let title = o["title"] as? String else { return nil }
            let icon = (o["icon"] as? String).map { UIApplicationShortcutIcon(systemImageName: $0) }
            return UIApplicationShortcutItem(type: "app.footballliveduel." + type, localizedTitle: title, localizedSubtitle: nil, icon: icon, userInfo: nil)
        }
        DispatchQueue.main.async { UIApplication.shared.shortcutItems = items; call.resolve() }
    }
    @objc func takeLink(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let a = AppLinks.pending
            AppLinks.pending = nil
            call.resolve(["a": a ?? ""])
        }
    }

    // ---------- Live Activity ----------
    @objc func laStart(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["ok": false, "why": "off"]); return }
            guard let code = call.getString("code"), let st = Self.state(call.getObject("state")) else { call.reject("Missing duel."); return }
            var running: Activity<DuelActivityAttributes>?
            for act in Activity<DuelActivityAttributes>.activities {
                if act.attributes.code == code && act.activityState == .active { running = act }
                else { Task { await act.end(nil, dismissalPolicy: .immediate) } }
            }
            if let act = running {
                Task { await act.update(ActivityContent(state: st, staleDate: nil)) }
                watch(act)
                call.resolve(["ok": true])
                return
            }
            let a = DuelActivityAttributes(code: code, meName: call.getString("meName") ?? "", oppName: call.getString("oppName") ?? "",
                                           home: call.getString("home") ?? "", away: call.getString("away") ?? "",
                                           homeColor: call.getString("homeColor") ?? "", awayColor: call.getString("awayColor") ?? "")
            let content = ActivityContent(state: st, staleDate: nil)
            do {
                // With push (paid Apple account): the server can update it while the app is closed
                let act = try Activity.request(attributes: a, content: content, pushType: .token)
                watch(act)
                call.resolve(["ok": true, "push": true])
            } catch {
                do {
                    // Free account (no Push capability): it still works while the app is open
                    let act = try Activity.request(attributes: a, content: content, pushType: nil)
                    watch(act)
                    call.resolve(["ok": true, "push": false])
                } catch {
                    call.resolve(["ok": false, "why": error.localizedDescription])
                }
            }
            return
        }
        #endif
        call.resolve(["ok": false, "why": "ios"])
    }

    @objc func laUpdate(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard let code = call.getString("code"), let st = Self.state(call.getObject("state")) else { call.reject("Missing duel."); return }
            guard let act = Activity<DuelActivityAttributes>.activities.first(where: { $0.attributes.code == code && $0.activityState == .active }) else {
                call.resolve(["ok": false]); return
            }
            Task { await act.update(ActivityContent(state: st, staleDate: nil)); call.resolve(["ok": true]) }
            return
        }
        #endif
        call.resolve(["ok": false])
    }

    // Full time: show the result, then iOS removes it from the Lock Screen after 1 hour
    @objc func laEnd(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            let code = call.getString("code") ?? ""
            let st = Self.state(call.getObject("state"))
            for act in Activity<DuelActivityAttributes>.activities where code.isEmpty || act.attributes.code == code {
                Task {
                    await act.end(st.map { ActivityContent(state: $0, staleDate: nil) },
                                  dismissalPolicy: st == nil ? .immediate : .after(Date().addingTimeInterval(3600)))
                }
            }
        }
        #endif
        call.resolve()
    }

    #if canImport(ActivityKit)
    @available(iOS 16.2, *)
    private func watch(_ act: Activity<DuelActivityAttributes>) {
        if watched.contains(act.id) { return }
        watched.insert(act.id)
        let code = act.attributes.code
        Task { [weak self] in
            for await data in act.pushTokenUpdates {
                let hex = data.map { String(format: "%02x", $0) }.joined()
                self?.notifyListeners("laToken", data: ["code": code, "token": hex], retainUntilConsumed: true)
            }
        }
    }

    @available(iOS 16.1, *)
    private static func state(_ o: JSObject?) -> DuelActivityAttributes.ContentState? {
        guard let o = o else { return nil }
        let num = { (k: String) -> Int in (o[k] as? NSNumber)?.intValue ?? Int(o[k] as? String ?? "") ?? 0 }
        return DuelActivityAttributes.ContentState(me: num("me"), opp: num("opp"), min: o["min"] as? String ?? "",
                                                   score: o["score"] as? String ?? "", note: o["note"] as? String ?? "",
                                                   live: o["live"] as? Bool ?? false, end: num("end"))
    }
    #endif
}
