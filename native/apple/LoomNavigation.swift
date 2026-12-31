import SwiftUI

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
