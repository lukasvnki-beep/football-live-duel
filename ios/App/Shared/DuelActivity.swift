import Foundation
#if canImport(ActivityKit)
import ActivityKit

// What a Live Activity of an online duel shows. Used by the app (to start / update it)
// and by the LiveDuelWidget extension (to draw it on the Lock Screen and in the Dynamic Island).
// The server sends the same "content-state" fields when it updates the activity by push (api/_push.js).
@available(iOS 16.1, *)
public struct DuelActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var me: Int          // my duel points
        public var opp: Int         // the opponent's duel points
        public var min: String      // match minute, e.g. "67′", "HT", "90+3′", "FT"
        public var score: String    // the real match score, e.g. "2 – 1"
        public var note: String     // short line, already in the player's language ("You lead by 12")
        public var live: Bool       // false at half time and full time
        public var end: Int         // 0 = playing, 1 = I won, 2 = I lost, 3 = draw
    }
    public var code: String         // duel code
    public var meName: String
    public var oppName: String
    public var home: String         // club initials, e.g. "PSG" (no logos)
    public var away: String
    public var homeColor: String    // "#rrggbb"
    public var awayColor: String
}
#endif
