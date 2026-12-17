export type RecordKind = 'Nawożenie' | 'Ochrona roślin' | 'Zbiór' | 'Notatka'

export type FarmField = {
  id: string
  name: string
  area: number
  crop: string
  variety: string
  soil: string
  ph: string
  season: string
  coordinates: [number, number][]
  createdAt: string
}

export type FarmRecord = {
  id: string
  date: string
  field: string
  kind: RecordKind
  product: string
  dose: string
  notes: string
}
