import SwiftUI
import UIKit

/// Inject once at the root. Dynamic colors resolve independently for each window.
final class LoomTheme: ObservableObject {
    let profile: LoomProfile
    let background, surface, soft, line, fieldEdge, ink, muted: Color
    let accent, accentText, onAccent, pressed, danger, warning, focus: Color

    var radius: CGFloat { profile.radius }
    var smallRadius: CGFloat { profile.smallRadius }
    var readingWidth: CGFloat { profile.readingWidth }
    var target: CGFloat { profile.target }

    init(_ profile: LoomProfile) {
        self.profile = profile
        func color(_ key: KeyPath<LoomProfile.Palette, UInt32>) -> Color {
            Color(light: profile.light[keyPath: key], dark: profile.dark[keyPath: key])
        }
        background = color(\.bg)
        surface = color(\.surface)
        soft = color(\.soft)
        line = color(\.line)
        fieldEdge = color(\.fieldEdge)
        ink = color(\.ink)
        muted = color(\.muted)
        accent = color(\.accent)
        accentText = color(\.accentText)
        onAccent = color(\.onAccent)
        pressed = color(\.accentPress)
        danger = color(\.red)
        warning = color(\.amber)
        focus = color(\.focus)
    }
}

extension Color {
    init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { traits in
            let value = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat((value >> 16) & 0xFF) / 255, green: CGFloat((value >> 8) & 0xFF) / 255,
                           blue: CGFloat(value & 0xFF) / 255, alpha: 1)
        })
    }
}

struct LoomButtonStyle: ButtonStyle {
    enum Kind { case primary, quiet, ghost }
    let kind: Kind
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.isEnabled) private var isEnabled
    @ScaledMetric private var scale: CGFloat = 1

    init(_ kind: Kind) { self.kind = kind }

    func makeBody(configuration: Configuration) -> some View {
        let metrics: LoomProfile.Control
        let fill: Color
        switch kind {
        case .primary:
            metrics = theme.profile.primary
            fill = configuration.isPressed ? theme.pressed : theme.accent
        case .quiet:
            metrics = theme.profile.quiet
            fill = configuration.isPressed ? theme.soft : theme.surface
        case .ghost:
            metrics = theme.profile.ghost
            fill = configuration.isPressed ? theme.soft : .clear
        }
        let shape = RoundedRectangle(cornerRadius: metrics.radius)
        return configuration.label
            .font(.system(size: metrics.fontSize * scale, weight: .semibold))
            .foregroundStyle(kind == .primary ? theme.onAccent : kind == .ghost ? theme.accentText : theme.ink)
            .padding(.horizontal, metrics.padX)
            .padding(.vertical, metrics.padY)
            .frame(minWidth: theme.target, minHeight: max(theme.target, metrics.height))
            .background(fill, in: shape)
            .overlay(shape.strokeBorder(kind == .quiet ? theme.line : .clear))
            .contentShape(Rectangle())
            .opacity(isEnabled ? 1 : 0.5)
    }
}

private struct FieldBox: ViewModifier {
    @EnvironmentObject private var theme: LoomTheme
    @ScaledMetric private var scale: CGFloat = 1
    let focused, invalid: Bool

    init(focused: Bool, invalid: Bool) {
        self.focused = focused
        self.invalid = invalid
    }

    func body(content: Content) -> some View {
        let metrics = theme.profile.field
        content
            .font(.system(size: metrics.fontSize * scale))
            .padding(.horizontal, metrics.padX)
            .padding(.vertical, metrics.padY)
            .frame(minHeight: max(theme.target, metrics.height))
            .overlay(RoundedRectangle(cornerRadius: metrics.radius)
                .strokeBorder(invalid ? theme.danger : focused ? theme.focus : theme.fieldEdge,
                              lineWidth: focused || invalid ? 2 : 1))
    }
}

private struct Ledger: ViewModifier {
    @EnvironmentObject private var theme: LoomTheme
    func body(content: Content) -> some View {
        content.listStyle(.plain).scrollContentBackground(.hidden).background(theme.background)
    }
}

private struct LedgerRow: ViewModifier {
    @EnvironmentObject private var theme: LoomTheme
    let selected: Bool
    func body(content: Content) -> some View {
        content.listRowBackground(selected ? theme.soft : theme.background).listRowSeparatorTint(theme.line)
    }
}

extension View {
    func fieldBox(focused: Bool = false, invalid: Bool = false) -> some View {
        modifier(FieldBox(focused: focused, invalid: invalid))
    }

    func ledger() -> some View { modifier(Ledger()) }

    func ledgerRow(selected: Bool = false) -> some View { modifier(LedgerRow(selected: selected)) }
}
