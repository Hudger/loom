import SwiftUI

struct Choice: Identifiable, Hashable {
    let id: String
    let name: String
    let detail: String
}

/// A menu for short lists and a searchable screen for longer lists.
struct ChoiceField: View {
    @EnvironmentObject private var theme: LoomTheme
    let label: String
    let placeholder: String
    let choices: [Choice]
    @Binding var selection: String
    var allowsNone = false

    private var selected: String { choices.first { $0.id == selection }?.name ?? placeholder }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink).accessibilityHidden(true)
            if choices.count >= theme.profile.searchThreshold {
                NavigationLink {
                    ChoiceList(title: label, placeholder: placeholder, choices: choices,
                               selection: $selection, allowsNone: allowsNone)
                } label: {
                    face(symbol: "chevron.right")
                }
            } else {
                Menu {
                    Picker(label, selection: $selection) {
                        if allowsNone {
                            Text(placeholder).tag("")
                        } else if selection.isEmpty {
                            Text(placeholder).tag("").disabled(true)
                        }
                        ForEach(choices) { Text($0.name).tag($0.id) }
                    }
                } label: {
                    face(symbol: "chevron.up.chevron.down")
                }
            }
        }
    }

    private func face(symbol: String) -> some View {
        HStack {
            Text(selected).foregroundStyle(selection.isEmpty ? theme.muted : theme.ink)
                .multilineTextAlignment(.leading)
            Spacer()
            Image(systemName: symbol).font(.caption).foregroundStyle(theme.muted)
        }
        .contentShape(Rectangle())
        .fieldBox()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(selected)
    }
}

private struct ChoiceList: View {
    @EnvironmentObject private var theme: LoomTheme
    let title: String
    let placeholder: String
    let choices: [Choice]
    @Binding var selection: String
    let allowsNone: Bool

    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    var body: some View {
        let search = query.trimmingCharacters(in: .whitespacesAndNewlines)
            .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
        let found = choices.filter { choice in
            search.isEmpty || [choice.name, choice.detail].contains {
                $0.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).contains(search)
            }
        }

        List {
            if allowsNone && search.isEmpty { row(Choice(id: "", name: placeholder, detail: "")) }
            ForEach(found) { row($0) }
            if found.isEmpty { Text("No matches.").foregroundStyle(theme.muted).ledgerRow() }
        }
        .ledger()
        .navigationTitle(title)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search")
    }

    private func row(_ choice: Choice) -> some View {
        Button {
            selection = choice.id
            dismiss()
        } label: {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(choice.name).foregroundStyle(theme.ink)
                    if !choice.detail.isEmpty { Text(choice.detail).font(.subheadline).foregroundStyle(theme.muted) }
                }
                Spacer()
                if choice.id == selection { Image(systemName: "checkmark").foregroundStyle(theme.accentText) }
            }
            .frame(minHeight: theme.target)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(choice.id == selection ? .isSelected : [])
        .ledgerRow()
    }
}

struct LoomSegments<Value: Hashable, Options: View>: View {
    @EnvironmentObject private var theme: LoomTheme
    let label: String
    @Binding var selection: Value
    @ViewBuilder let options: () -> Options
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let picker = Picker(label, selection: $selection, content: options)
        Group {
            if typeSize.isAccessibilitySize { picker.pickerStyle(.menu) }
            else { picker.pickerStyle(.segmented) }
        }
        .frame(minHeight: theme.target)
    }
}

struct LoomCounter: View {
    @EnvironmentObject private var theme: LoomTheme
    let label: String
    @Binding var value: Int
    let range: ClosedRange<Int>

    var body: some View {
        Stepper(value: $value, in: range) {
            LabeledContent(label, value: "\(value)").monospacedDigit()
        }
        .frame(minHeight: theme.target)
        .accessibilityValue("\(value)")
    }
}

struct LoomToggle: View {
    @EnvironmentObject private var theme: LoomTheme
    let label: String
    @Binding var isOn: Bool

    var body: some View {
        Toggle(isOn: $isOn) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
        }
        .tint(theme.accent)
        .frame(minHeight: theme.target)
    }
}
