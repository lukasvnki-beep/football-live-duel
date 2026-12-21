import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = AppViewController()
        window?.makeKeyAndVisible()

        // Opened from a quick action (long-press on the icon) or by tapping the Live Activity
        if let item = connectionOptions.shortcutItem { handle(item) }
        for ctx in connectionOptions.urlContexts where ctx.url.scheme == "liveduel" { openDuel(ctx.url) }

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        completionHandler(handle(shortcutItem))
    }

    @discardableResult
    private func handle(_ item: UIApplicationShortcutItem) -> Bool {
        let type = item.type.components(separatedBy: ".").last ?? ""
        guard ["find", "duels"].contains(type) else { return false }
        AppLinks.post(type)
        return true
    }

    // liveduel://duel/<code> from the Live Activity
    private func openDuel(_ url: URL) {
        let code = url.lastPathComponent.lowercased()
        if url.host == "duel", code.range(of: "^[a-z0-9]{8}$", options: .regularExpression) != nil { AppLinks.post("duel:" + code) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        let mine = URLContexts.filter { $0.url.scheme == "liveduel" }
        mine.forEach { openDuel($0.url) }
        let rest = URLContexts.subtracting(mine)
        if !rest.isEmpty { SceneDelegateProxy.shared.scene(scene, openURLContexts: rest) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
