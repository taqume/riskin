import Foundation
import FoundationModels

@main struct Decision {
    static func main() async throws {
        guard SystemLanguageModel.default.availability == .available,
              let prompt = readLine() else { exit(2) }
        let session = LanguageModelSession(instructions: """
        You run a valueless token simulation. Select one action based on this user's goal, recorded prices and balances.
        BUY spends tUSDC. SELL and REDUCE spend existing tMON. Never exceed the stated bounds.
        Use entry only for BUY, exit only for SELL or REDUCE. Never trade on insufficient data. Select WAIT if unsure. Amount is in whole token units including decimals.
        """)
        // Constrain output shape without choosing a direction or trade size for the model.
        func variant(_ name: String, _ actions: [String], _ signals: [String], noOrder: Bool = false) -> DynamicGenerationSchema {
            let amount = noOrder
                ? DynamicGenerationSchema(name: "NoOrderSize", anyOf: ["0"])
                : DynamicGenerationSchema(type: String.self)
            return DynamicGenerationSchema(name: name, properties: [
                .init(name: "action", schema: .init(name: name + "Action", anyOf: actions)),
                .init(name: "amount", description: "Decimal order size, zero if no order.", schema: amount),
                .init(name: "signal", schema: .init(name: name + "Signal", anyOf: signals))
            ])
        }
        let choice = DynamicGenerationSchema(name: "Choice", anyOf: [
            variant("Purchase", ["BUY"], ["entry","limitedBudget"]),
            variant("Sale", ["SELL","REDUCE"], ["exit","limitedBudget"]),
            variant("Observe", ["WAIT","HOLD","SKIP"], ["limitedBudget","noSignal","uncertainty"], noOrder: true)
        ])
        let schema = try GenerationSchema(root: choice, dependencies: [])
        let result = try await session.respond(to: prompt, schema: schema, options: GenerationOptions(samplingMode: .greedy))
        print(result.content.jsonString)
    }
}
