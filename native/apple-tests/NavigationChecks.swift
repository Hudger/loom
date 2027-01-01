@main
struct NavigationChecks {
    static func main() {
        let today = LoomIslandItem("today", title: "Today", symbol: "house")
        let more = LoomIslandItem("more", title: "More", symbol: "ellipsis", allowsReselection: true)
        var current = "today"
        var writes: [String] = []
        func select(_ item: LoomIslandItem<String>) {
            item.select(current: current) { value in
                current = value
                writes.append(value)
            }
        }
        select(today)
        precondition(writes.isEmpty)
        select(more)
        select(more)
        select(today)
        select(today)
        precondition(writes == ["more", "more", "today"])
        print("Island selection: default, change and opt-in reselect passed")
    }
}
