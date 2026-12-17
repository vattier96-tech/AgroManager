import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Activity,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  CloudSun,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Leaf,
  Map,
  Menu,
  Pencil,
  Plus,
  Settings,
  Sprout,
  Tractor,
  Trash2,
  Wheat,
  X,
} from 'lucide-react'
import FieldMap from './components/FieldMap'
import type { FarmField, FarmRecord, RecordKind } from './types'

type Section =
  | 'Pulpit'
  | 'Mapa pól'
  | 'Uprawy'
  | 'Nawożenie'
  | 'Ochrona roślin'
  | 'Zbiory'
  | 'Dokumenty'

const nav: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: 'Pulpit', icon: LayoutDashboard },
  { label: 'Mapa pól', icon: Map },
  { label: 'Uprawy', icon: Sprout },
  { label: 'Nawożenie', icon: FlaskConical },
  { label: 'Ochrona roślin', icon: Leaf },
  { label: 'Zbiory', icon: Wheat },
  { label: 'Dokumenty', icon: FileText },
]

const CURRENT_SEASON = '2026 / 2027'

const load = <T,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

export default function App() {
  const [section, setSection] = useState<Section>('Pulpit')
  const [fields, setFields] = useState<FarmField[]>(() => load('agromanager-fields', []))
  const [records, setRecords] = useState<FarmRecord[]>(() => load('agromanager-records', []))
  const [mobileMenu, setMobileMenu] = useState(false)

  const [showRecord, setShowRecord] = useState(false)
  const [recordForm, setRecordForm] = useState<{
    date: string
    field: string
    kind: RecordKind
    product: string
    dose: string
    notes: string
  }>({
    date: new Date().toISOString().slice(0, 10),
    field: '',
    kind: 'Nawożenie',
    product: '',
    dose: '',
    notes: '',
  })

  const [fieldModal, setFieldModal] = useState<{
    mode: 'create' | 'edit'
    id?: string
    coordinates: [number, number][]
    area: number
    name: string
    crop: string
    variety: string
    soil: string
    ph: string
    season: string
  } | null>(null)

  useEffect(() => {
    localStorage.setItem('agromanager-fields', JSON.stringify(fields))
  }, [fields])

  useEffect(() => {
    localStorage.setItem('agromanager-records', JSON.stringify(records))
  }, [records])

  const totalArea = useMemo(
    () => fields.reduce((sum, field) => sum + field.area, 0),
    [fields]
  )

  const handlePolygonDrawn = (coordinates: [number, number][], area: number) => {
    const nextNumber = fields.length + 1
    setFieldModal({
      mode: 'create',
      coordinates,
      area,
      name: `Pole ${nextNumber}`,
      crop: 'Nie przypisano',
      variety: '',
      soil: 'Nie określono',
      ph: '',
      season: CURRENT_SEASON,
    })
  }

  const openEditField = (field: FarmField) => {
    setFieldModal({
      mode: 'edit',
      id: field.id,
      coordinates: field.coordinates,
      area: field.area,
      name: field.name,
      crop: field.crop,
      variety: field.variety ?? '',
      soil: field.soil,
      ph: field.ph,
      season: field.season ?? CURRENT_SEASON,
    })
  }

  const saveFieldModal = (event: FormEvent) => {
    event.preventDefault()
    if (!fieldModal) return

    if (fieldModal.mode === 'create') {
      const newField: FarmField = {
        id: crypto.randomUUID(),
        name: fieldModal.name.trim() || `Pole ${fields.length + 1}`,
        area: fieldModal.area,
        crop: fieldModal.crop.trim() || 'Nie przypisano',
        variety: fieldModal.variety.trim(),
        soil: fieldModal.soil.trim() || 'Nie określono',
        ph: fieldModal.ph.trim(),
        season: fieldModal.season.trim() || CURRENT_SEASON,
        coordinates: fieldModal.coordinates,
        createdAt: new Date().toISOString(),
      }
      setFields((current) => [...current, newField])
    } else if (fieldModal.id) {
      setFields((current) =>
        current.map((f) =>
          f.id === fieldModal.id
            ? {
                ...f,
                name: fieldModal.name.trim() || f.name,
                crop: fieldModal.crop.trim() || 'Nie przypisano',
                variety: fieldModal.variety.trim(),
                soil: fieldModal.soil.trim() || 'Nie określono',
                ph: fieldModal.ph.trim(),
                season: fieldModal.season.trim() || CURRENT_SEASON,
              }
            : f
        )
      )
    }
    setFieldModal(null)
  }

  const deleteField = (id: string) => {
    setFields((current) => current.filter((f) => f.id !== id))
  }

  const saveRecord = (event: FormEvent) => {
    event.preventDefault()
    setRecords((current) => [{ ...recordForm, id: crypto.randomUUID() }, ...current])
    setShowRecord(false)
    setRecordForm({
      date: new Date().toISOString().slice(0, 10),
      field: '',
      kind: 'Nawożenie',
      product: '',
      dose: '',
      notes: '',
    })
  }

  const todayLabel = new Date().toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Sprout size={22} />
          </div>
          <div>
            <strong>AgroManager</strong>
            <span>GOSPODARSTWO POD KONTROLĄ</span>
          </div>
          <button
            type="button"
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Zamknij menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="farm-switch">
          <div className="farm-avatar">G</div>
          <div>
            <strong>Moje gospodarstwo</strong>
            <span>Panel właściciela</span>
          </div>
          <ChevronDown size={16} />
        </div>

        <div className="nav-caption">MENU GŁÓWNE</div>
        <nav>
          {nav.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                className={section === item.label ? 'nav-item active' : 'nav-item'}
                onClick={() => {
                  setSection(item.label)
                  setMobileMenu(false)
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.label === 'Mapa pól' && fields.length > 0 && <small>{fields.length}</small>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="season-card">
            <div className="season-icon">
              <CalendarDays size={17} />
            </div>
            <div>
              <span>AKTUALNY SEZON</span>
              <strong>{CURRENT_SEASON}</strong>
            </div>
            <span className="season-dot" />
          </div>
          <button type="button" className="nav-item" onClick={() => setSection('Dokumenty')}>
            <Settings size={18} />
            <span>Ustawienia</span>
          </button>
          <div className="profile">
            <div className="profile-avatar">RK</div>
            <div>
              <strong>Rolnik</strong>
              <span>Właściciel</span>
            </div>
            <CircleHelp size={17} />
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <button
          type="button"
          className="mobile-scrim"
          onClick={() => setMobileMenu(false)}
          aria-label="Zamknij menu"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMobileMenu(true)}
              aria-label="Otwórz menu"
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              Gospodarstwo <span>/</span> <strong>{section}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="today">
              <CalendarDays size={15} /> {todayLabel}
            </div>
            <button type="button" className="icon-button" aria-label="Powiadomienia">
              <Bell size={18} />
              <i />
            </button>
            <div className="top-avatar">RK</div>
          </div>
        </header>

        <div className="page-content">
          {section === 'Pulpit' && (
            <Dashboard
              fields={fields}
              totalArea={totalArea}
              records={records}
              onNavigate={setSection}
              onAdd={() => setShowRecord(true)}
            />
          )}

          {section === 'Mapa pól' && (
            <section>
              <PageHeading
                eyebrow="EWIDENCJA GRUNTÓW"
                title="Mapa pól"
                description="Narysuj granice działek, aby obliczyć ich powierzchnię i rozpocząć prowadzenie ewidencji."
              />
              <div className="map-layout">
                <div className="map-panel">
                  <div className="panel-heading">
                    <div>
                      <strong>Granice gospodarstwa</strong>
                      <span>OpenStreetMap · rysowanie i usuwanie na mapie</span>
                    </div>
                    <span className="live-tag">
                      <i /> MAPA ONLINE
                    </span>
                  </div>
                  <FieldMap
                    fields={fields}
                    onPolygonDrawn={handlePolygonDrawn}
                    onFieldDeleted={deleteField}
                  />
                  <div className="map-legend">
                    <span>
                      <i className="legend-field" /> Zapisane pola
                    </span>
                    <span>Wybierz wielokąt lub prostokąt po lewej stronie mapy, aby dodać pole.</span>
                  </div>
                </div>

                <div className="map-side">
                  <div className="stat-card compact-stat">
                    <span>ŁĄCZNA POWIERZCHNIA</span>
                    <strong>
                      {totalArea.toFixed(2)} <small>ha</small>
                    </strong>
                    <em>{fields.length} zapisanych pól</em>
                  </div>

                  <div className="panel field-list">
                    <div className="panel-heading">
                      <div>
                        <strong>Twoje pola</strong>
                        <span>Lista zapisanych działek</span>
                      </div>
                      <span className="count-pill">{fields.length}</span>
                    </div>
                    {fields.length === 0 ? (
                      <EmptyState
                        title="Nie dodano jeszcze pól"
                        text="Narysuj pierwszą działkę na mapie. Jej powierzchnia zostanie obliczona automatycznie."
                      />
                    ) : (
                      fields.map((field) => (
                        <div className="field-row" key={field.id}>
                          <div className="field-symbol">
                            <Sprout size={17} />
                          </div>
                          <div className="field-info">
                            <strong>{field.name}</strong>
                            <span>
                              {field.crop} · {field.soil}
                            </span>
                          </div>
                          <b>{field.area.toFixed(2)} ha</b>
                          <button
                            type="button"
                            className="icon-button"
                            title="Edytuj pole"
                            onClick={() => openEditField(field)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            title="Usuń pole"
                            onClick={() => deleteField(field.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="hint-card">
                    <CircleHelp size={18} />
                    <p>
                      <strong>Wskazówka</strong>
                      <br />
                      Po narysowaniu granicy otworzy się okno z nazwą pola, uprawą, klasą gleby i pH.
                      Wszystkie dane zapisują się automatycznie w tej przeglądarce.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {section === 'Uprawy' && (
            <section>
              <PageHeading
                eyebrow="PLANOWANIE PRODUKCJI"
                title="Uprawy"
                description="Przypisuj rośliny, odmiany, klasę gleby i pH do pól w aktualnym sezonie."
              />
              <div className="panel">
                <PanelTitle title="Pola i uprawy" subtitle={`Aktualny sezon ${CURRENT_SEASON}`} />
                {fields.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Pole</th>
                          <th>Powierzchnia</th>
                          <th>Uprawa</th>
                          <th>Odmiana</th>
                          <th>Gleba / pH</th>
                          <th>Akcje</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fields.map((f) => (
                          <tr key={f.id}>
                            <td>
                              <strong>{f.name}</strong>
                            </td>
                            <td>{f.area.toFixed(2)} ha</td>
                            <td>{f.crop}</td>
                            <td>{f.variety || '—'}</td>
                            <td>
                              {f.soil}
                              {f.ph ? ` · pH ${f.ph}` : ''}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="outline-button"
                                onClick={() => openEditField(f)}
                              >
                                <Pencil size={13} /> Edytuj
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    title="Brak pól do zaplanowania"
                    text="Najpierw dodaj działki w module Mapa pól."
                  />
                )}
              </div>
            </section>
          )}

          {['Nawożenie', 'Ochrona roślin', 'Zbiory', 'Dokumenty'].includes(section) && (
            <section>
              <PageHeading
                eyebrow="EWIDENCJA GOSPODARSTWA"
                title={section}
                description={
                  section === 'Dokumenty'
                    ? 'Dokumentacja i zestawienia gospodarstwa w jednym miejscu.'
                    : `Rejestruj i przeglądaj wpisy: ${section.toLowerCase()}.`
                }
                action={
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      setRecordForm((f) => ({
                        ...f,
                        kind:
                          section === 'Ochrona roślin'
                            ? 'Ochrona roślin'
                            : section === 'Zbiory'
                              ? 'Zbiór'
                              : 'Nawożenie',
                      }))
                      setShowRecord(true)
                    }}
                  >
                    <Plus size={17} /> Dodaj wpis
                  </button>
                }
              />
              <Records
                records={records.filter(
                  (r) =>
                    section === 'Dokumenty' ||
                    (section === 'Nawożenie'
                      ? r.kind === 'Nawożenie'
                      : section === 'Ochrona roślin'
                        ? r.kind === 'Ochrona roślin'
                        : r.kind === 'Zbiór')
                )}
              />
            </section>
          )}
        </div>
      </main>

      {fieldModal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFieldModal(null)
          }}
        >
          <form className="modal" onSubmit={saveFieldModal}>
            <div className="modal-head">
              <div>
                <span>{fieldModal.mode === 'create' ? 'NOWE POLE' : 'EDYCJA POLA'}</span>
                <h2>
                  {fieldModal.mode === 'create'
                    ? `Zapisz pole (${fieldModal.area.toFixed(2)} ha)`
                    : `Edytuj: ${fieldModal.name}`}
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setFieldModal(null)}
                aria-label="Zamknij"
              >
                <X size={19} />
              </button>
            </div>
            <label>
              Nazwa pola
              <input
                required
                value={fieldModal.name}
                onChange={(e) => setFieldModal({ ...fieldModal, name: e.target.value })}
                placeholder="np. Za stodołą, Działka 125"
              />
            </label>
            <div className="form-grid">
              <label>
                Uprawa
                <input
                  value={fieldModal.crop}
                  onChange={(e) => setFieldModal({ ...fieldModal, crop: e.target.value })}
                  placeholder="np. Kukurydza, Pszenica"
                />
              </label>
              <label>
                Odmiana
                <input
                  value={fieldModal.variety}
                  onChange={(e) => setFieldModal({ ...fieldModal, variety: e.target.value })}
                  placeholder="opcjonalnie"
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                Klasa gleby
                <input
                  value={fieldModal.soil}
                  onChange={(e) => setFieldModal({ ...fieldModal, soil: e.target.value })}
                  placeholder="np. IIIa, IVb"
                />
              </label>
              <label>
                pH gleby
                <input
                  value={fieldModal.ph}
                  onChange={(e) => setFieldModal({ ...fieldModal, ph: e.target.value })}
                  placeholder="np. 6.5"
                />
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setFieldModal(null)}
              >
                Anuluj
              </button>
              <button className="primary-button" type="submit">
                Zapisz pole
              </button>
            </div>
          </form>
        </div>
      )}

      {showRecord && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowRecord(false)
          }}
        >
          <form className="modal" onSubmit={saveRecord}>
            <div className="modal-head">
              <div>
                <span>NOWY WPIS</span>
                <h2>Dodaj do ewidencji</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowRecord(false)}
                aria-label="Zamknij"
              >
                <X size={19} />
              </button>
            </div>
            <label>
              Rodzaj wpisu
              <select
                value={recordForm.kind}
                onChange={(e) =>
                  setRecordForm({ ...recordForm, kind: e.target.value as RecordKind })
                }
              >
                <option>Nawożenie</option>
                <option>Ochrona roślin</option>
                <option>Zbiór</option>
                <option>Notatka</option>
              </select>
            </label>
            <div className="form-grid">
              <label>
                Data
                <input
                  type="date"
                  value={recordForm.date}
                  onChange={(e) => setRecordForm({ ...recordForm, date: e.target.value })}
                  required
                />
              </label>
              <label>
                Pole
                <select
                  value={recordForm.field}
                  onChange={(e) => setRecordForm({ ...recordForm, field: e.target.value })}
                >
                  <option value="">Nie przypisano</option>
                  {fields.map((f) => (
                    <option key={f.id}>{f.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Środek / produkt / opis
              <input
                value={recordForm.product}
                onChange={(e) => setRecordForm({ ...recordForm, product: e.target.value })}
                placeholder="np. Saletrzak, NPK, nazwa środka"
              />
            </label>
            <label>
              Dawka / ilość
              <input
                value={recordForm.dose}
                onChange={(e) => setRecordForm({ ...recordForm, dose: e.target.value })}
                placeholder="np. 200 kg/ha"
              />
            </label>
            <label>
              Uwagi
              <textarea
                rows={3}
                value={recordForm.notes}
                onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })}
                placeholder="Dodatkowe informacje..."
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowRecord(false)}
              >
                Anuluj
              </button>
              <button className="primary-button" type="submit">
                Zapisz wpis
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}

function PanelTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="panel-heading">
      <div>
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
    </div>
  )
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Sprout size={22} />
      </div>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  )
}

function Records({ records }: { records: FarmRecord[] }) {
  return (
    <div className="panel">
      <PanelTitle title="Historia wpisów" subtitle="Zapisane operacje gospodarcze" />
      {records.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Rodzaj</th>
                <th>Pole</th>
                <th>Produkt / opis</th>
                <th>Dawka / ilość</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.date + 'T12:00:00').toLocaleDateString('pl-PL')}</td>
                  <td>
                    <span className="kind-tag">{r.kind}</span>
                  </td>
                  <td>{r.field || '—'}</td>
                  <td>{r.product || '—'}</td>
                  <td>{r.dose || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="Brak wpisów w ewidencji"
          text="Dodaj pierwszy wpis, aby rozpocząć prowadzenie historii zabiegów i prac."
        />
      )}
    </div>
  )
}

function Dashboard({
  fields,
  totalArea,
  records,
  onNavigate,
  onAdd,
}: {
  fields: FarmField[]
  totalArea: number
  records: FarmRecord[]
  onNavigate: (s: Section) => void
  onAdd: () => void
}) {
  const weekday = new Date()
    .toLocaleDateString('pl-PL', { weekday: 'long' })
    .toUpperCase()

  return (
    <section>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            {weekday} · SEZON {CURRENT_SEASON}
          </div>
          <h1>
            Dzień dobry! <span>👋</span>
          </h1>
          <p>Oto przegląd Twojego gospodarstwa. Wszystko, co ważne, w jednym miejscu.</p>
        </div>
        <button type="button" className="primary-button" onClick={onAdd}>
          <Plus size={17} /> Dodaj wpis
        </button>
      </div>

      <div className="stats-grid">
        <StatCard
          icon={Map}
          label="POWIERZCHNIA PÓL"
          value={totalArea.toFixed(2)}
          unit="ha"
          note={`${fields.length} zapisanych działek`}
          tone="green"
        />
        <StatCard
          icon={Sprout}
          label="ZAPLANOWANE UPRAWY"
          value={fields.filter((f) => f.crop !== 'Nie przypisano').length.toString()}
          unit=""
          note="Pola z przypisaną uprawą"
          tone="blue"
        />
        <StatCard
          icon={Activity}
          label="WPISY W EWIDENCJI"
          value={records.length.toString()}
          unit=""
          note="Wszystkie zapisane operacje"
          tone="orange"
        />
        <StatCard
          icon={CloudSun}
          label="POGODA"
          value="—"
          unit=""
          note="Moduł pogody — w przygotowaniu"
          tone="purple"
        />
      </div>

      <div className="dashboard-grid">
        <div className="panel overview-panel">
          <div className="panel-heading">
            <div>
              <strong>Twoje gospodarstwo</strong>
              <span>Podstawowe informacje i szybki dostęp do pól</span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('Mapa pól')}
            >
              Otwórz mapę <ArrowUpRight size={15} />
            </button>
          </div>
          {fields.length ? (
            fields.slice(0, 4).map((f) => (
              <div className="field-row" key={f.id}>
                <div className="field-symbol">
                  <Sprout size={17} />
                </div>
                <div className="field-info">
                  <strong>{f.name}</strong>
                  <span>{f.crop}</span>
                </div>
                <b>{f.area.toFixed(2)} ha</b>
              </div>
            ))
          ) : (
            <EmptyState
              title="Zacznij od dodania swoich pól"
              text="Narysuj granice działek na mapie. System obliczy powierzchnię i przygotuje miejsce na historię upraw, nawożenia oraz zbiorów."
            />
          )}
          <button
            type="button"
            className="outline-button full-button"
            onClick={() => onNavigate('Mapa pól')}
          >
            <Plus size={16} /> Dodaj / zarządzaj polami
          </button>
        </div>

        <div className="right-stack">
          <div className="panel quick-panel">
            <div className="panel-heading">
              <div>
                <strong>Szybkie działania</strong>
                <span>Najczęściej używane moduły</span>
              </div>
            </div>
            <button
              type="button"
              className="quick-action"
              onClick={() => onNavigate('Mapa pól')}
            >
              <span className="quick-icon green">
                <Map size={17} />
              </span>
              <span>
                <strong>Dodaj pole na mapie</strong>
                <small>Wyznacz granice działki</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button type="button" className="quick-action" onClick={onAdd}>
              <span className="quick-icon orange">
                <FlaskConical size={17} />
              </span>
              <span>
                <strong>Zapisz zabieg lub pracę</strong>
                <small>Uzupełnij ewidencję</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button
              type="button"
              className="quick-action"
              onClick={() => onNavigate('Uprawy')}
            >
              <span className="quick-icon blue">
                <Sprout size={17} />
              </span>
              <span>
                <strong>Planuj uprawy</strong>
                <small>Przypisz rośliny do pól</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
          </div>

          <div className="season-note">
            <div className="season-note-icon">
              <Tractor size={19} />
            </div>
            <div>
              <strong>Gospodarstwo pod kontrolą</strong>
              <p>
                Dodawaj dane na bieżąco — AgroManager będzie budował historię Twoich pól i sezonów.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-note">
        <span>
          AgroManager <b>v0.1.0</b>
        </span>
        <span>
          <i /> Dane zapisują się lokalnie w tej przeglądarce
        </span>
      </div>
    </section>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  unit,
  note,
  tone,
}: {
  icon: typeof Map
  label: string
  value: string
  unit: string
  note: string
  tone: string
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon ${tone}`}>
          <Icon size={18} />
        </div>
      </div>
      <div className="stat-value">
        {value}
        <small>{unit}</small>
      </div>
      <div className="stat-note">{note}</div>
    </div>
  )
}
