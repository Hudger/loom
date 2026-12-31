import SwiftUI

struct LoomNavigation<Tabs: View, Sidebar: View, Content: View, Detail: View>: View {
    @EnvironmentObject private var theme: LoomTheme
    @Environment(\.horizontalSizeClass) private var widthClass
    @ViewBuilder let tabs: () -> Tabs
    @ViewBuilder let sidebar: () -> Sidebar
    @ViewBuilder let content: () -> Content
    @ViewBuilder let detail: () -> Detail

    var body: some View {
        if widthClass == .compact {
            tabs()
        } else {
            NavigationSplitView {
                sidebar().navigationSplitViewColumnWidth(min: 200, ideal: theme.profile.railWidth, max: 280)
            } content: {
                content().navigationSplitViewColumnWidth(min: 320, ideal: 380, max: 460)
            } detail: {
                detail()
            }
            .navigationSplitViewStyle(.balanced)
        }
    }
}
