import ActivityKit
import SwiftUI
import WidgetKit

// Live Activity of an online duel: Lock Screen banner + Dynamic Island.
// Original look in the app's colours (dark blue background, green for you). Clubs are coloured shields with initials, no logos.
@main
struct LiveDuelWidgetBundle: WidgetBundle {
    var body: some Widget {
        DuelLiveActivity()
    }
}

private let bg = Color(red: 8 / 255, green: 17 / 255, blue: 30 / 255)
private let panel = Color(red: 23 / 255, green: 40 / 255, blue: 60 / 255)
private let green = Color(red: 100 / 255, green: 239 / 255, blue: 176 / 255)
private let gold = Color(red: 1, green: 215 / 255, blue: 124 / 255)
private let red = Color(red: 1, green: 107 / 255, blue: 107 / 255)
private let muted = Color(red: 169 / 255, green: 187 / 255, blue: 207 / 255)

private func hex(_ s: String) -> Color {
    var h = s.trimmingCharacters(in: .whitespaces)
    if h.hasPrefix("#") { h.removeFirst() }
    guard h.count == 6, let v = UInt32(h, radix: 16) else { return Color(red: 0.36, green: 0.42, blue: 0.49) }
    return Color(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
}
private func light(_ s: String) -> Bool {
    var h = s; if h.hasPrefix("#") { h.removeFirst() }
    guard h.count == 6, let v = UInt32(h, radix: 16) else { return false }
    let r = Double((v >> 16) & 255) / 255, g = Double((v >> 8) & 255) / 255, b = Double(v & 255) / 255
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62
}

// A small shield with the club's initials
struct Shield: View {
    let text: String
    let color: String
    var size: CGFloat = 26
    var body: some View {
        ZStack {
            ShieldShape().fill(hex(color))
            ShieldShape().stroke(Color.white.opacity(0.25), lineWidth: 1)
            Text(text.prefix(3).uppercased())
                .font(.system(size: size * 0.3, weight: .heavy, design: .rounded))
                .foregroundColor(light(color) ? bg : .white)
                .minimumScaleFactor(0.5)
                .padding(.bottom, size * 0.08)
        }
        .frame(width: size, height: size * 1.12)
    }
}
struct ShieldShape: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: r.minY + r.height * 0.08))
        p.addLine(to: CGPoint(x: r.midX, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY + r.height * 0.08))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY + r.height * 0.5))
        p.addQuadCurve(to: CGPoint(x: r.midX, y: r.maxY), control: CGPoint(x: r.maxX, y: r.minY + r.height * 0.88))
        p.addQuadCurve(to: CGPoint(x: r.minX, y: r.minY + r.height * 0.5), control: CGPoint(x: r.minX, y: r.minY + r.height * 0.88))
        p.closeSubpath()
        return p
    }
}

private func endColor(_ s: DuelActivityAttributes.ContentState) -> Color {
    switch s.end { case 1: return gold; case 2: return red; case 3: return muted; default: return green }
}

struct MinuteBadge: View {
    let s: DuelActivityAttributes.ContentState
    var body: some View {
        HStack(spacing: 4) {
            if s.live { Circle().fill(red).frame(width: 6, height: 6) }
            Text(s.min).font(.system(size: 13, weight: .bold, design: .rounded)).monospacedDigit()
        }
        .foregroundColor(s.live ? .white : muted)
    }
}

struct PlayerScore: View {
    let name: String
    let pts: Int
    let mine: Bool
    var body: some View {
        VStack(alignment: mine ? .leading : .trailing, spacing: 0) {
            Text(name).font(.system(size: 12, weight: .semibold)).foregroundColor(mine ? green : muted).lineLimit(1)
            Text("\(pts)").font(.system(size: 30, weight: .heavy, design: .rounded)).monospacedDigit()
                .foregroundColor(mine ? green : .white)
                .contentTransition(.numericText())
        }
    }
}

struct LockScreenView: View {
    let a: DuelActivityAttributes
    let s: DuelActivityAttributes.ContentState
    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 8) {
                Shield(text: a.home, color: a.homeColor, size: 20)
                Text(s.score).font(.system(size: 14, weight: .bold, design: .rounded)).monospacedDigit().foregroundColor(.white)
                Shield(text: a.away, color: a.awayColor, size: 20)
                Spacer()
                Text("LIVE DUEL").font(.system(size: 10, weight: .heavy)).kerning(1).foregroundColor(green.opacity(0.8))
                MinuteBadge(s: s)
            }
            HStack(alignment: .bottom) {
                PlayerScore(name: a.meName, pts: s.me, mine: true)
                Spacer()
                Text("VS").font(.system(size: 11, weight: .heavy)).foregroundColor(muted).padding(.bottom, 8)
                Spacer()
                PlayerScore(name: a.oppName, pts: s.opp, mine: false)
            }
            if !s.note.isEmpty {
                Text(s.note).font(.system(size: 12, weight: .semibold)).foregroundColor(endColor(s))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
                    .background(RoundedRectangle(cornerRadius: 8).fill(panel))
            }
        }
        .padding(14)
    }
}

struct DuelLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: DuelActivityAttributes.self) { ctx in
            LockScreenView(a: ctx.attributes, s: ctx.state)
                .activityBackgroundTint(bg)
                .activitySystemActionForegroundColor(green)
                .widgetURL(URL(string: "liveduel://duel/" + ctx.attributes.code))
        } dynamicIsland: { ctx in
            let s = ctx.state, a = ctx.attributes
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    PlayerScore(name: a.meName, pts: s.me, mine: true).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PlayerScore(name: a.oppName, pts: s.opp, mine: false).padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 4) {
                        HStack(spacing: 6) {
                            Shield(text: a.home, color: a.homeColor, size: 16)
                            Text(s.score).font(.system(size: 13, weight: .bold, design: .rounded)).monospacedDigit()
                            Shield(text: a.away, color: a.awayColor, size: 16)
                        }
                        MinuteBadge(s: s)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if !s.note.isEmpty {
                        Text(s.note).font(.system(size: 12, weight: .semibold)).foregroundColor(endColor(s))
                    }
                }
            } compactLeading: {
                Text("\(s.me)").font(.system(size: 14, weight: .heavy, design: .rounded)).monospacedDigit().foregroundColor(green)
            } compactTrailing: {
                Text("\(s.opp)").font(.system(size: 14, weight: .heavy, design: .rounded)).monospacedDigit().foregroundColor(.white)
            } minimal: {
                let d = s.me - s.opp
                Text(d > 0 ? "+\(d)" : "\(d)").font(.system(size: 12, weight: .heavy, design: .rounded)).monospacedDigit()
                    .foregroundColor(d > 0 ? green : d < 0 ? red : .white)
            }
            .widgetURL(URL(string: "liveduel://duel/" + a.code))
            .keylineTint(green)
        }
    }
}
