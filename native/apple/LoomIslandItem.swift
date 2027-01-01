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

    func select(current: Value, send: (Value) -> Void) {
        guard value != current || allowsReselection else { return }
        send(value)
    }
}
