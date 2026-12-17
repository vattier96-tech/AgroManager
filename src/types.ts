export type FarmField = {
  id: string
  name: string
  area: number
  crop: string
  soil: string
  ph: string
  coordinates: [number, number][]
  createdAt: string
}

export type FarmRecord = {
  id: string
  date: string
  field: string
  kind: 'Nawożenie' | 'Ochrona roślin' | 'Zbiór' | 'Notatka'
  product: string
  dose: string
  notes: string
}