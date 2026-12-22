import UIKit
import Capacitor
import AuthenticationServices

// The app's main screen: the Capacitor web view with a few native touches.
// - no rubber-band bounce when you scroll past the top or bottom (feels like a real app)
// - no link previews on long press
// - our own small plugin "NativeAuth" for Sign in with Apple and Google (see native.js on the website)
// - our plugin "LiveDuel" for the Live Activity, the icon badge and the quick actions (LiveDuel.swift)
class AppViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(NativeAuthPlugin())
        bridge?.registerPluginInstance(LiveDuelPlugin())
        let bg = UIColor(red: 8 / 255, green: 17 / 255, blue: 30 / 255, alpha: 1)
        view.backgroundColor = bg
        webView?.isOpaque = false
        webView?.backgroundColor = bg
        webView?.scrollView.backgroundColor = bg
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.allowsLinkPreview = false
    }
}

// Sign in with Apple (needs the paid Apple Developer account and the "Sign in with Apple" capability in Xcode)
// and Google (opens Google's sign-in page in a secure system window and returns to the app).
@objc(NativeAuthPlugin)
public class NativeAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "NativeAuthPlugin"
    public let jsName = "NativeAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "apple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "web", returnType: CAPPluginReturnPromise)
    ]
    private var appleCall: CAPPluginCall?
    private var webSession: ASWebAuthenticationSession?

    private func anchor() -> ASPresentationAnchor {
        if let w = bridge?.viewController?.view.window { return w }
        let scene = UIApplication.shared.connectedScenes.first { $0 is UIWindowScene } as? UIWindowScene
        return scene?.windows.first { $0.isKeyWindow } ?? scene?.windows.first ?? UIWindow()
    }
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { anchor() }
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { anchor() }

    @objc func apple(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.appleCall = call
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = appleCall else { return }
        appleCall = nil
        guard let cred = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = cred.identityToken, let token = String(data: data, encoding: .utf8) else {
            call.reject("Apple did not return a sign-in token.", "FAILED")
            return
        }
        let name = [cred.fullName?.givenName, cred.fullName?.familyName].compactMap { $0 }.joined(separator: " ")
        // The one-time authorization code lets the server get a refresh token, so it can revoke it when the account is deleted
        let code = cred.authorizationCode.flatMap { String(data: $0, encoding: .utf8) } ?? ""
        call.resolve(["identityToken": token, "authorizationCode": code, "user": cred.user, "email": cred.email ?? "", "name": name])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = appleCall else { return }
        appleCall = nil
        if (error as? ASAuthorizationError)?.code == .canceled {
            call.reject("canceled", "CANCELED")
        } else {
            call.reject(error.localizedDescription, "FAILED")
        }
    }

    // Opens a sign-in page (Google) in a secure system window; resolves with the address it came back to
    @objc func web(_ call: CAPPluginCall) {
        guard let s = call.getString("url"), let url = URL(string: s), let scheme = call.getString("scheme") else {
            call.reject("Missing url or scheme.", "FAILED")
            return
        }
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { callbackURL, error in
                self.webSession = nil
                if let callbackURL = callbackURL {
                    call.resolve(["url": callbackURL.absoluteString])
                } else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                    call.reject("canceled", "CANCELED")
                } else {
                    call.reject(error?.localizedDescription ?? "Sign-in failed.", "FAILED")
                }
            }
            session.presentationContextProvider = self
            self.webSession = session
            if !session.start() { self.webSession = nil; call.reject("Could not open the sign-in window.", "FAILED") }
        }
    }
}
