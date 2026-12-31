import SwiftUI

struct SectionTitle: View {
    @EnvironmentObject private var theme: LoomTheme
    let title: String
    var count: Int?

    var body: some View {
        HStack(spacing: 8) {
            Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
            if let count {
                Text("\(count)").font(.subheadline.monospacedDigit()).foregroundStyle(theme.muted)
            }
        }
        .textCase(nil)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

/// A short status word on a 4pt corner, never color alone.
struct Tag: View {
    @EnvironmentObject private var theme: LoomTheme
    let text: String

    var body: some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .foregroundStyle(theme.muted)
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .overlay(RoundedRectangle(cornerRadius: theme.smallRadius).strokeBorder(theme.line))
    }
}

struct EmptyState: View {
    @EnvironmentObject private var theme: LoomTheme
    let symbol: String
    let title: String
    let message: String
    var actionTitle: String?
    var action: () -> Void = {}

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: symbol).font(.title).foregroundStyle(theme.muted).accessibilityHidden(true)
            Text(title).font(.headline).foregroundStyle(theme.ink)
            Text(message).font(.subheadline).foregroundStyle(theme.muted).multilineTextAlignment(.center)
            if let actionTitle {
                Button(actionTitle, action: action).buttonStyle(LoomButtonStyle(.quiet)).padding(.top, 8)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 32)
        .padding(.horizontal, 24)
    }
}

/// An error or warning with an icon, so meaning never depends on color.
struct Notice: View {
    @EnvironmentObject private var theme: LoomTheme
    enum Tone { case error, warning, info }
    let message: String
    var tone = Tone.error

    var body: some View {
        Label {
            Text(message).foregroundStyle(theme.ink).fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: tone == .info ? "info.circle" : "exclamationmark.triangle")
                .foregroundStyle(tone == .error ? theme.danger : tone == .warning ? theme.warning : theme.accentText)
        }
        .font(.subheadline)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

struct PageTitle: View {
    @EnvironmentObject private var theme: LoomTheme
    let lead: String
    let accent: String

    var body: some View {
        (Text(lead + " ") + Text(accent).italic().foregroundColor(theme.accentText))
            .font(.system(.largeTitle, design: .serif))
            .foregroundColor(theme.ink)
            .accessibilityAddTraits(.isHeader)
    }
}

/// An ordered-dither progress bar: dense at the start, thinning to a sharp cap.
struct DitherMeter: View {
    @EnvironmentObject private var theme: LoomTheme
    let fraction: Double

    var body: some View {
        let cell = theme.profile.cell
        let bayer = theme.profile.plate.map { (Double($0) + 0.5) / 16 }
        let ink = theme.accent
        let filled = min(max(fraction, 0), 1)
        Canvas { context, size in
            let width = size.width * filled
            var dots = Path()
            for row in 0..<Int(size.height / cell) {
                for column in 0..<Int(width / cell) {
                    let density = 1 - 0.55 * Double(column) * Double(cell) / Double(max(width, 1))
                    if bayer[(row % 4) * 4 + column % 4] < density {
                        dots.addRect(CGRect(x: CGFloat(column) * cell, y: CGFloat(row) * cell, width: cell, height: cell))
                    }
                }
            }
            context.fill(dots, with: .color(ink))
            if width > 0 {
                context.fill(Path(CGRect(x: max(0, width - cell), y: 0, width: min(cell, width), height: size.height)), with: .color(ink))
            }
        }
        .frame(height: 8)
        .background(theme.soft)
        .clipShape(RoundedRectangle(cornerRadius: 2))
        .accessibilityHidden(true)
    }
}

struct LoomCompletion: View {
    @EnvironmentObject private var theme: LoomTheme
    let progress: LoomProgress

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            DitherMeter(fraction: progress.fraction)
            Text(progress.label).font(.caption.monospacedDigit()).foregroundStyle(theme.muted)
        }
        .accessibilityElement(children: .combine)
    }
}

struct LoomMetric: View {
    @EnvironmentObject private var theme: LoomTheme
    let label: String
    let value: Int
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 2) {
                Text("\(value)").font(.title2.weight(.semibold).monospacedDigit()).foregroundStyle(theme.ink)
                Text(label).font(.caption.weight(.semibold)).foregroundStyle(theme.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .padding(.horizontal, 10)
            .background(selected ? theme.soft : theme.background, in: RoundedRectangle(cornerRadius: theme.radius))
            .overlay(RoundedRectangle(cornerRadius: theme.radius)
                .strokeBorder(selected ? theme.accentText : theme.line, lineWidth: selected ? 2 : 1))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(label): \(value)")
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
