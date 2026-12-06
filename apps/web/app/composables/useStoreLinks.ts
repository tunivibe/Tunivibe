/** The store's links, by page name, with the key of their label. */
export interface StoreLink {
  name: string
  label: string
}

export function useStoreLinks() {
  const shop: StoreLink[] = [
    { name: 'nouveau-drop', label: 'page.newDrop' },
    { name: 'homme', label: 'page.men' },
    { name: 'femme', label: 'page.women' },
  ]
  const main: StoreLink[] = [...shop, { name: 'notre-histoire', label: 'page.story' }]
  const help: StoreLink[] = [
    { name: 'aide-livraison', label: 'page.delivery' },
    { name: 'aide-retours', label: 'page.returns' },
    { name: 'aide-guide-des-tailles', label: 'page.sizeGuide' },
  ]
  const legal: StoreLink[] = [
    { name: 'conditions-de-vente', label: 'page.terms' },
    { name: 'confidentialite', label: 'page.privacy' },
  ]
  return { shop, main, help, legal }
}
