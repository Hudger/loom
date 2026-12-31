import SwiftUI

struct LoomTaskRow<Detail: View>: View {
    @EnvironmentObject private var theme: LoomTheme
    let title: String
    let done: Bool
    let pending: Bool
    let enabled: Bool
    let context: String
    let toggle: () -> Void
    let edit: () -> Void
    @ViewBuilder let detail: () -> Detail

    var body: some View {
        HStack(alignment: .top, spacing: 4) {
            Button(action: toggle) {
                Group {
                    if pending {
                        ProgressView()
                    } else {
                        Image(systemName: done ? "checkmark.circle.fill" : "circle")
                            .font(.title3)
                            .foregroundStyle(done ? theme.accentText : theme.muted)
                    }
                }
                .frame(width: theme.target, height: theme.target)
                .contentShape(Rectangle())
            }
            .buttonStyle(.borderless)
            .disabled(!enabled)
            .accessibilityLabel(done ? "Reopen \(title)" : "Complete \(title)")

            Button(action: edit) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(.body)
                        .foregroundStyle(done ? theme.muted : theme.ink)
                        .strikethrough(done)
                        .multilineTextAlignment(.leading)
                    detail()
                    if !context.isEmpty {
                        Text(context).font(.subheadline).foregroundStyle(theme.muted).multilineTextAlignment(.leading)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: theme.target, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.borderless)
            .accessibilityHint("Edits this task")
        }
        .accessibilityElement(children: .contain)
    }
}

struct LoomRecordRow: View {
    @EnvironmentObject private var theme: LoomTheme
    let name, tag, detail, summary: String

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(name).font(.body.weight(.semibold)).foregroundStyle(theme.ink)
                    if !tag.isEmpty { Tag(text: tag) }
                }
                if !detail.isEmpty {
                    Text(detail).font(.subheadline).foregroundStyle(theme.muted)
                }
                if !summary.isEmpty {
                    Text(summary).font(.caption).foregroundStyle(theme.muted)
                }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(theme.muted)
                .accessibilityHidden(true)
        }
        .frame(minHeight: theme.target)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
