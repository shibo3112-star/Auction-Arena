import Capacitor
import StoreKit

@objc(ArenaBridgeViewController)
class ArenaBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ArenaStorePlugin())
    }
}

@objc(ArenaStorePlugin)
public class ArenaStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ArenaStorePlugin"
    public let jsName = "ArenaStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]
    private let productID = "auctionarena.premium"
    private var updates: Task<Void, Never>?
    public override func load() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard let self else { return }
                if case .verified(let transaction) = result, transaction.productID == self.productID {
                    await transaction.finish()
                    let active = await self.entitled()
                    await MainActor.run { self.notifyListeners("entitlementChanged", data: ["premium": active]) }
                }
            }
        }
    }
    deinit { updates?.cancel() }
    private func entitled() async -> Bool {
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.productID == productID, t.revocationDate == nil { return true }
        }
        return false
    }
    @objc func status(_ call: CAPPluginCall) {
        Task { @MainActor in
            let active = await entitled()
            let product = try? await Product.products(for: [productID]).first
            call.resolve(["premium": active, "available": product != nil, "price": product?.displayPrice ?? ""])
        }
    }
    @objc func purchase(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                guard let product = try await Product.products(for: [productID]).first else { call.reject("Produkt nicht verfügbar"); return }
                switch try await product.purchase() {
                case .success(let result):
                    guard case .verified(let t) = result, t.productID == productID else { call.reject("Kauf nicht verifiziert"); return }
                    await t.finish()
                    call.resolve(["premium": await entitled(), "state": "success"])
                case .pending: call.resolve(["premium": await entitled(), "state": "pending"])
                case .userCancelled: call.resolve(["premium": await entitled(), "state": "cancelled"])
                @unknown default: call.reject("Unbekannter Kaufstatus")
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func restore(_ call: CAPPluginCall) {
        Task { @MainActor in
            do { try await AppStore.sync(); call.resolve(["premium": await entitled()]) }
            catch { call.reject(error.localizedDescription) }
        }
    }
}
