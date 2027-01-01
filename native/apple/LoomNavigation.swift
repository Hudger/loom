import Combine
import SwiftUI
import UIKit

private struct LoomColumnsKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    var loomShowsColumns: Bool {
        get { self[LoomColumnsKey.self] }
        set { self[LoomColumnsKey.self] = newValue }
    }
}

struct LoomNavigation<Tabs: View, Sidebar: View, Content: View, Detail: View>: View {
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.horizontalSizeClass) private var widthClass
    @ViewBuilder let tabs: () -> Tabs
    @ViewBuilder let sidebar: () -> Sidebar
    @ViewBuilder let content: () -> Content
    @ViewBuilder let detail: () -> Detail

    var body: some View {
        GeometryReader { window in
            if widthClass == .compact || window.size.width < theme.profile.splitWidth {
                tabs().environment(\.loomShowsColumns, false)
            } else {
                NavigationSplitView {
                    sidebar().navigationSplitViewColumnWidth(min: 200, ideal: theme.profile.railWidth, max: 280)
                } content: {
                    content().navigationSplitViewColumnWidth(min: 320, ideal: 380, max: 460)
                } detail: {
                    detail()
                }
                .navigationSplitViewStyle(.balanced)
                .environment(\.loomShowsColumns, true)
            }
        }
    }
}

/// Use a single namespace for the rows in one split-view sidebar. Selection
/// moves the background, not the labels or their VoiceOver hit areas.
struct LoomSidebarRow: View {
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let title: String
    let symbol: String
    let selected: Bool
    let plate: Namespace.ID
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label {
                Text(title)
                    .font(.body)
                    .fontWeight(selected ? .semibold : .regular)
                    .foregroundStyle(selected ? theme.surface : theme.ink)
            } icon: {
                Image(systemName: symbol)
                    .foregroundStyle(selected ? theme.surface : theme.muted)
                    .frame(width: 22)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 12)
            .frame(maxWidth: .infinity, minHeight: theme.target, alignment: .leading)
            .contentShape(Rectangle())
            .background {
                if selected {
                    RoundedRectangle(cornerRadius: theme.profile.radius, style: .continuous)
                        .fill(theme.ink)
                        .matchedGeometryEffect(id: "loom-sidebar-plate", in: plate)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
        .animation(reduceMotion ? nil : .timingCurve(0.23, 0.5, 0.4, 1, duration: 0.175), value: selected)
    }
}

/// One destination in `LoomIsland`. Selection stays in the host's model.
struct LoomIslandItem<Value: Hashable>: Identifiable {
    let value: Value
    let title: String
    let symbol: String
    let badge: Int
    let accessibilityIdentifier: String?
    let allowsReselection: Bool

    var id: Value { value }

    init(
        _ value: Value,
        title: String,
        symbol: String,
        badge: Int = 0,
        accessibilityIdentifier: String? = nil,
        allowsReselection: Bool = false
    ) {
        self.value = value
        self.title = title
        self.symbol = symbol
        self.badge = badge
        self.accessibilityIdentifier = accessibilityIdentifier
        self.allowsReselection = allowsReselection
    }
}

/// Floating opaque navigation capsule above the bottom safe area. The host keeps
/// its native navigation stacks; this view only bridges the current selection,
/// symbols, labels, badges and accessibility.
struct LoomIsland<Value: Hashable>: View {
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Binding var selection: Value
    let items: [LoomIslandItem<Value>]
    let metrics: LoomProfile.Island
    @Namespace private var plate

    var body: some View {
        HStack(spacing: 0) {
            ForEach(items) { item in
                LoomIslandButton(
                    item: item,
                    selected: item.value == selection,
                    metrics: metrics,
                    plate: plate
                ) {
                    guard selection != item.value || item.allowsReselection else { return }
                    selection = item.value
                }
            }
        }
        .padding(metrics.padding)
        .frame(maxWidth: metrics.maxWidth)
        .background {
            Capsule(style: .continuous)
                .fill(theme.surface)
                .shadow(color: Color.black.opacity(0.12), radius: 14, y: 6)
                .overlay(Capsule(style: .continuous).strokeBorder(theme.line, lineWidth: 1))
        }
        .frame(maxWidth: .infinity)
        .animation(
            reduceMotion ? nil : .timingCurve(0.23, 0.5, 0.4, 1, duration: Double(metrics.travelMs) / 1000),
            value: selection
        )
    }
}

private struct LoomIslandButton<Value: Hashable>: View {
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .caption2) private var labelSize: CGFloat
    @ScaledMetric(relativeTo: .caption2) private var badgeSize: CGFloat
    let item: LoomIslandItem<Value>
    let selected: Bool
    let metrics: LoomProfile.Island
    let plate: Namespace.ID
    let action: () -> Void

    init(
        item: LoomIslandItem<Value>,
        selected: Bool,
        metrics: LoomProfile.Island,
        plate: Namespace.ID,
        action: @escaping () -> Void
    ) {
        self.item = item
        self.selected = selected
        self.metrics = metrics
        self.plate = plate
        self.action = action
        _labelSize = ScaledMetric(wrappedValue: metrics.labelSize, relativeTo: .caption2)
        _badgeSize = ScaledMetric(wrappedValue: 10, relativeTo: .caption2)
    }

    private var minimumHeight: CGFloat {
        max(metrics.height, theme.target)
    }

    var body: some View {
        Button(action: action) {
            VStack(spacing: 3) {
                well
                Text(item.title)
                    .font(.system(size: labelSize, weight: selected ? .semibold : .medium))
                    .foregroundStyle(selected ? theme.ink : theme.muted)
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
                    .minimumScaleFactor(typeSize.isAccessibilitySize ? 0.6 : 0.78)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
            }
            .padding(.horizontal, 2)
            .frame(maxWidth: .infinity, minHeight: minimumHeight)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(minWidth: theme.target, maxWidth: .infinity, minHeight: minimumHeight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(item.title))
        .accessibilityValue(Text(item.badge > 0 ? "\(item.badge)" : ""))
        .accessibilityAddTraits(selected ? [.isSelected] : [])
        .loomAccessibilityIdentifier(item.accessibilityIdentifier)
    }

    private var well: some View {
        ZStack {
            if selected {
                Capsule(style: .continuous)
                    .fill(theme.ink)
                    .matchedGeometryEffect(id: "loom-island-plate", in: plate)
            }
            Image(systemName: item.symbol)
                .font(.system(size: metrics.glyph, weight: .medium))
                .foregroundStyle(selected ? theme.surface : theme.muted)
        }
        .frame(width: metrics.plateWidth, height: metrics.plateHeight)
        .overlay(alignment: .topTrailing) {
            if item.badge > 0 {
                Text(item.badge > 99 ? "99+" : "\(item.badge)")
                    .font(.system(size: badgeSize, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(theme.background)
                    .padding(.horizontal, 4)
                    .padding(.vertical, 2)
                    .frame(minWidth: 16, minHeight: 16)
                    .background(theme.danger, in: Capsule())
                    .offset(x: 2, y: -3)
            }
        }
        .accessibilityHidden(true)
    }
}

private extension View {
    @ViewBuilder
    func loomAccessibilityIdentifier(_ identifier: String?) -> some View {
        if let identifier {
            accessibilityIdentifier(identifier)
        } else {
            self
        }
    }
}

extension View {
    /// Hides the system tab bar on a TabView page (and its pushed destinations)
    /// while the floating island is active. Leaves older profiles untouched.
    @ViewBuilder
    func loomHidesTabBar(_ hidden: Bool) -> some View {
        if hidden {
            toolbar(.hidden, for: .tabBar)
        } else {
            self
        }
    }

    /// Floats the navigation island above the bottom safe area and reserves
    /// scroll space so the last row stays clear. Hides while the keyboard is up.
    /// Returns the view unchanged when the profile has no island metrics.
    @ViewBuilder
    func loomIsland<Value: Hashable>(
        selection: Binding<Value>,
        items: [LoomIslandItem<Value>],
        metrics: LoomProfile.Island?
    ) -> some View {
        if let metrics {
            modifier(LoomIslandInset(selection: selection, items: items, metrics: metrics))
        } else {
            self
        }
    }
}

private struct LoomIslandInset<Value: Hashable>: ViewModifier {
    @EnvironmentObject private var theme: LoomTheme
    @Binding var selection: Value
    let items: [LoomIslandItem<Value>]
    let metrics: LoomProfile.Island
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var keyboardVisible = false

    func body(content: Content) -> some View {
        content
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if !keyboardVisible {
                    LoomIsland(selection: $selection, items: items, metrics: metrics)
                        .padding(.horizontal, metrics.gutter)
                        .padding(.top, metrics.offset)
                        .padding(.bottom, metrics.offset)
                        .background {
                            LinearGradient(colors: [.clear, theme.background], startPoint: .top, endPoint: .bottom)
                                .allowsHitTesting(false)
                        }
                        .transition(.opacity)
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
                setKeyboard(true)
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
                setKeyboard(false)
            }
    }

    private func setKeyboard(_ visible: Bool) {
        guard keyboardVisible != visible else { return }
        withAnimation(reduceMotion ? nil : .easeInOut(duration: Double(metrics.travelMs) / 1000)) {
            keyboardVisible = visible
        }
    }
}
