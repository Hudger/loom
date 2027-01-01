import Foundation

struct LoomProfile: Decodable, Sendable {
    struct Palette: Decodable, Sendable {
        let bg, surface, raised, soft, hover, ink, muted, line, edge, fieldEdge: UInt32
        let accent, accentHover, accentPress, accentText, onAccent, red, green, amber, focus: UInt32
    }

    struct Control: Decodable, Sendable {
        let height, padX, padY, radius, fontSize: CGFloat
    }

    struct Island: Decodable, Sendable {
        let gutter, offset, maxWidth, padding, height, glyph, plateWidth, plateHeight, labelSize: CGFloat
        let travelMs: UInt32
    }

    let light, dark: Palette
    let target, radius, smallRadius, panelRadius, readingWidth, railWidth, splitWidth, cell: CGFloat
    let searchThreshold: Int
    let plate: [Int]
    let primary, quiet, ghost, field: Control
    /// Absent in older profiles; those keep the standard system tab bar.
    let island: Island?

    static func decode(_ json: String) throws -> Self {
        let profile = try JSONDecoder().decode(Self.self, from: Data(json.utf8))
        guard profile.cell >= 1, profile.plate.sorted() == Array(0..<16), profile.target >= 44 else {
            throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "Invalid Apple control or ink profile"))
        }
        if let island = profile.island {
            guard island.gutter >= 0, island.offset >= 0, island.maxWidth > 0, island.padding >= 0,
                  island.height >= 44, island.glyph > 0, island.plateWidth > 0, island.plateHeight > 0,
                  island.labelSize > 0, island.travelMs > 0 else {
                throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "Invalid Apple navigation island profile"))
            }
        }
        return profile
    }
}

struct LoomProgress: Decodable, Equatable, Sendable {
    let value, total: Int
    let fraction: Double
    let label: String
}
