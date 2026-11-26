import React, { useEffect, useMemo, useState } from 'react'
import i18n from '@dhis2/d2-i18n'
import { AlertBar, CircularLoader, Layer } from '@dhis2/ui'
import { useDataQuery } from '@dhis2/app-runtime'
import { Navigate, useParams } from 'react-router-dom'
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CircleAlert,
    Cloud,
    FileCode2,
    FilePlus2,
    Link2,
    Plus,
    Settings2,
    ShieldCheck,
    Trash2,
    Upload,
    UsersRound,
    X,
} from 'lucide-react'
import { useAccess } from '../context/AccessContext'
import useSessionCachedQuery from './services/engines/sessionCachedQuery'
import { RolesQuery } from './services/getRoles'
import { dataSettingsStoreQuery } from './services/getSettingsStore'
import { initialPrototypeConfig, migrateLegacySettings } from './settingsPrototypeData'
import './settingsPrototype.css'

export const SETTINGS_SECTIONS = [
    { id: 'programmes', label: i18n.t('Programmes') },
    { id: 'mapping', label: i18n.t('Observed data mapping') },
    { id: 'setups', label: i18n.t('Prediction setups') },
    { id: 'actions', label: i18n.t('Actions and roles') },
    { id: 'templates', label: i18n.t('Templates') },
    { id: 'connections', label: i18n.t('Connections') },
]

const ID_FIELDS_BY_ROLE = {
    Administrator: 'administrator',
    'Programme Officer': 'programmeOfficer',
    'Reviewer-certifier': 'reviewer',
}

const LEGACY_SECTION_REDIRECTS = {
    forecast: 'mapping',
    roles: 'actions',
    general: 'actions',
}

const newId = () => `prototype-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

const FormField = ({ label, hint, children }) => (
    <label className="prototypeField">
        <span className="prototypeFieldLabel">{label}</span>
        {children}
        {hint && <small>{hint}</small>}
    </label>
)

const StatusPill = ({ children, tone = 'neutral' }) => (
    <span className={`prototypePill prototypePill${tone}`}>{children}</span>
)

const EmptyState = ({ icon: Icon = FilePlus2, title, detail, action }) => (
    <div className="prototypeEmpty">
        <span className="prototypeEmptyIcon"><Icon size={22} /></span>
        <h3>{title}</h3>
        <p>{detail}</p>
        {action}
    </div>
)

const PrototypeModal = ({ title, onClose, children, wide = false }) => (
    <div className="prototypeModalBackdrop" role="presentation" onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
    }}>
        <section
            className={`prototypeModal ${wide ? 'prototypeModalWide' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <header className="prototypeModalHeader">
                <h2>{title}</h2>
                <button type="button" className="prototypeIconButton" aria-label={i18n.t('Close')} onClick={onClose}>
                    <X size={18} />
                </button>
            </header>
            {children}
        </section>
    </div>
)

const makeWizardDraft = () => ({
    name: '',
    cadence: 'Monthly',
    dataSource: 'routine',
    officerGroup: '',
    templateName: '',
    recipientsName: '',
    actionText: '',
})

const SettingsPage = () => {
    const { section } = useParams()
    const activeSection = SETTINGS_SECTIONS.find((item) => item.id === section)
    const { canConfigure } = useAccess()
    const { loading: settingsLoading, data: settingsData, error: settingsError } = useDataQuery(dataSettingsStoreQuery)
    const { data: roleData, loading: rolesLoading, error: rolesError } = useSessionCachedQuery(RolesQuery, 'user-roles')
    const [config, setConfig] = useState(() => migrateLegacySettings(null))
    const [savedSnapshot, setSavedSnapshot] = useState(null)
    const [isInitialized, setIsInitialized] = useState(false)
    const [notice, setNotice] = useState('')
    const [wizardOpen, setWizardOpen] = useState(false)
    const [wizardStep, setWizardStep] = useState(0)
    const [wizardDraft, setWizardDraft] = useState(makeWizardDraft)
    const [editingProgrammeId, setEditingProgrammeId] = useState('')
    const [setupOpen, setSetupOpen] = useState(false)
    const [setupDraft, setSetupDraft] = useState({ name: '', programme: '', model: '' })
    const [selectedSetupId, setSelectedSetupId] = useState('')
    const [selectedProgrammeId, setSelectedProgrammeId] = useState('')
    const [templateDraft, setTemplateDraft] = useState(null)
    const [uploadName, setUploadName] = useState('')

    useEffect(() => {
        if (settingsLoading || isInitialized) return
        const migrated = migrateLegacySettings(settingsData?.dataStore)
        setConfig(migrated)
        setSavedSnapshot(JSON.stringify(migrated))
        setIsInitialized(true)
    }, [isInitialized, settingsData, settingsLoading])

    const isDirty = savedSnapshot !== null && JSON.stringify(config) !== savedSnapshot
    const roleNames = useMemo(() => {
        const roles = [
            ...(roleData?.userRoles?.userRoles || []),
            ...(roleData?.userGroups?.userGroups || []),
        ]
        return new Map(roles.map((item) => [item.id, item.displayName]))
    }, [roleData])
    const currentProgrammeId = selectedProgrammeId || config.programmes[0]?.id || ''
    const currentProgramme = config.programmes.find((item) => item.id === currentProgrammeId)
    const currentSetup = config.setups.find((item) => item.id === selectedSetupId) || config.setups[0]
    const settingsErrorCode = settingsError?.details?.httpStatusCode

    const updateConfig = (key, value) => setConfig((current) => ({ ...current, [key]: value }))
    const updateMapping = (id, patch) => updateConfig(
        'mappings',
        config.mappings.map((row) => row.id === id ? { ...row, ...patch } : row)
    )
    const updateClimate = (id, patch) => updateConfig(
        'climateVariables',
        config.climateVariables.map((row) => row.id === id ? { ...row, ...patch } : row)
    )
    const updateAction = (key, value) => {
        const currentActions = config.actions[currentProgrammeId] || { language: 'English', alert: '', watch: '', normal: '' }
        updateConfig('actions', {
            ...config.actions,
            [currentProgrammeId]: { ...currentActions, [key]: value },
        })
    }

    const handleSave = () => {
        if (!canConfigure || !isDirty) return
        setSavedSnapshot(JSON.stringify(config))
        setNotice(i18n.t('Changes are applied for this session only. API integration is not connected yet.'))
    }

    const openWizard = () => {
        setEditingProgrammeId('')
        setWizardDraft(makeWizardDraft())
        setWizardStep(0)
        setWizardOpen(true)
    }

    const finishWizard = () => {
        const programmeId = editingProgrammeId || newId()
        const existingProgramme = config.programmes.find((item) => item.id === programmeId)
        const programme = {
            ...existingProgramme,
            id: programmeId,
            name: wizardDraft.name.trim(),
            cadence: wizardDraft.cadence,
            prediction: wizardDraft.dataSource === 'prediction' ? 'Yes' : 'No',
            owner: wizardDraft.officerGroup.trim() || i18n.t('Not assigned'),
            readiness: existingProgramme?.readiness || i18n.t('Setup in progress'),
            active: existingProgramme?.active ?? true,
        }
        const nextConfig = {
            ...config,
            programmes: editingProgrammeId
                ? config.programmes.map((item) => item.id === editingProgrammeId ? { ...item, ...programme } : item)
                : [...config.programmes, programme],
            actions: editingProgrammeId ? config.actions : {
                ...config.actions,
                [programmeId]: { language: 'English', alert: wizardDraft.actionText, watch: '', normal: '' },
            },
            templates: wizardDraft.templateName.trim()
                ? [...config.templates, {
                    id: newId(),
                    name: wizardDraft.templateName.trim(),
                    programme: programme.name,
                    programmeId,
                    editor: 'Builder',
                    level: i18n.t('Officer selects level'),
                    version: 'v1',
                    status: 'Draft',
                    recipients: wizardDraft.recipientsName.trim() || i18n.t('No default list'),
                }]
                : config.templates,
            recipients: wizardDraft.recipientsName.trim()
                ? [...config.recipients, { id: newId(), name: wizardDraft.recipientsName.trim(), count: i18n.t('New list · no recipients'), channels: [] }]
                : config.recipients,
        }
        setConfig(nextConfig)
        setSelectedProgrammeId(programmeId)
        setWizardOpen(false)
        setNotice(i18n.t('Programme added to this prototype session.'))
    }

    const addMapping = () => {
        const id = newId()
        updateConfig('mappings', [...config.mappings, {
            id,
            name: i18n.t('New data'),
            dataElement: '',
            aggregation: 'Sum',
            state: i18n.t('Not mapped'),
            usedBy: i18n.t('Not used yet'),
            programmeId: currentProgrammeId,
        }])
    }

    const addClimateVariable = () => updateConfig('climateVariables', [
        ...config.climateVariables,
        { id: newId(), name: i18n.t('New climate variable'), unit: '', historical: '', forecast: '', outlook: '', usedBy: i18n.t('Not used yet') },
    ])

    const addSetup = (event) => {
        event.preventDefault()
        if (!setupDraft.name.trim()) return
        const programme = config.programmes.find((item) => item.id === setupDraft.programme)
        const setup = {
            ...setupDraft,
            id: newId(),
            programmeName: programme?.name || '',
            status: i18n.t('Prototype · not connected'),
            schedule: i18n.t('Schedule will come from CHAP'),
            unit: i18n.t('Organisation units will come from CHAP'),
            alert: i18n.t('Alert policy will come from CHAP'),
        }
        updateConfig('setups', [...config.setups, setup])
        setSelectedSetupId(setup.id)
        setSetupOpen(false)
        setSetupDraft({ name: '', programme: '', model: '' })
    }

    if (LEGACY_SECTION_REDIRECTS[section]) {
        return <Navigate to={`/settings/${LEGACY_SECTION_REDIRECTS[section]}`} replace />
    }
    if (!activeSection) return <Navigate to="/settings/programmes" replace />
    if (!isInitialized && settingsLoading) {
        return (
            <Layer level="auto" position="fixed" translucent>
                <div className="prototypeLoader"><CircularLoader /></div>
            </Layer>
        )
    }

    const tabContent = () => {
        if (section === 'programmes') {
            if (config.programmes.length === 0) {
                return (
                    <section className="prototypeWelcome">
                        <div className="prototypeWelcomeIcon"><UsersRound size={25} /></div>
                        <h2>{i18n.t('Add your first programme')}</h2>
                        <p>{i18n.t('A programme is one bulletin stream, such as Malaria or EPI monthly. Adding one walks you through everything it needs, one page at a time. Steps that do not apply are skipped.')}</p>
                        <ol className="prototypeStepsInline">
                            {['Basics', 'Prediction setup or observed data', 'Actions', 'Template', 'Recipients', 'Ready'].map((step, index) => (
                                <li key={step}><span>{index + 1}</span>{i18n.t(step)}</li>
                            ))}
                        </ol>
                        <button className="prototypeButton prototypeButtonPrimary" type="button" onClick={openWizard}>
                            <Plus size={17} /> {i18n.t('Add programme')}
                        </button>
                    </section>
                )
            }
            return (
                <section className="prototypePanel">
                    <div className="prototypePanelHeading">
                        <div>
                            <h2>{i18n.t('Programmes')}</h2>
                            <p>{i18n.t('Each programme has its own prediction setup or observed data, actions, templates and recipients. Changing one never changes another.')}</p>
                        </div>
                        <button className="prototypeButton prototypeButtonPrimary" type="button" onClick={openWizard}>
                            <Plus size={16} /> {i18n.t('Add programme')}
                        </button>
                    </div>
                    <div className="prototypeTableWrap">
                        <table className="prototypeTable">
                            <thead><tr>
                                <th>{i18n.t('Programme')}</th><th>{i18n.t('Period')}</th>
                                <th>{i18n.t('Predictions')}</th><th>{i18n.t('Programme Officer group')}</th>
                                <th>{i18n.t('Ready to generate?')}</th><th>{i18n.t('Actions')}</th>
                            </tr></thead>
                            <tbody>
                                {config.programmes.map((programme) => (
                                    <tr key={programme.id}>
                                        <td><strong>{programme.name}</strong></td>
                                        <td>{programme.cadence}</td>
                                        <td>{programme.prediction}</td>
                                        <td>{programme.owner}</td>
                                        <td><StatusPill tone={programme.readiness === 'Ready' ? 'success' : 'warning'}>{programme.readiness}</StatusPill></td>
                                        <td>
                                            <button className="prototypeTextButton" type="button" onClick={() => {
                                                setEditingProgrammeId(programme.id)
                                                setWizardDraft({
                                                    ...makeWizardDraft(),
                                                    name: programme.name,
                                                    cadence: programme.cadence,
                                                    officerGroup: programme.owner,
                                                    dataSource: programme.prediction === 'No' ? 'routine' : 'prediction',
                                                })
                                                setWizardStep(0)
                                                setWizardOpen(true)
                                            }}>{i18n.t('Edit basics')}</button>
                                            <button className="prototypeIconButton prototypeDangerButton" type="button" aria-label={i18n.t('Deactivate {{name}}', { name: programme.name })} onClick={() => updateConfig('programmes', config.programmes.map((item) => item.id === programme.id ? { ...item, active: !item.active, readiness: item.active ? i18n.t('Deactivated') : i18n.t('Setup in progress') } : item))}>
                                                {programme.active ? <Trash2 size={16} /> : <Check size={16} />}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="prototypeNote"><CircleAlert size={16} />{i18n.t('Deactivating a programme stops new bulletins. Certified bulletins stay in the archive.')}</div>
                </section>
            )
        }

        if (section === 'mapping') {
            const visibleMappings = config.mappings.filter((item) => !item.programmeId || !currentProgrammeId || item.programmeId === currentProgrammeId)
            return (
                <>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading">
                            <div>
                                <h2>{i18n.t('Observed data for routine reports')}</h2>
                                <p>{i18n.t('Only programmes without a CHAP prediction setup appear here. Existing settings values are shown as migrated rows.')}</p>
                            </div>
                            <StatusPill>{visibleMappings.length} {i18n.t('mapped')}</StatusPill>
                        </div>
                        <div className="prototypeToolbar">
                            <div className="prototypeChoiceGroup" role="group" aria-label={i18n.t('Programme')}>
                                {config.programmes.length === 0
                                    ? <span className="prototypeMuted">{i18n.t('No programmes yet')}</span>
                                    : config.programmes.map((programme) => (
                                        <button key={programme.id} type="button" className={`prototypeChoice ${programme.id === currentProgrammeId ? 'prototypeChoiceActive' : ''}`} onClick={() => setSelectedProgrammeId(programme.id)}>{programme.name}</button>
                                    ))}
                            </div>
                            {config.programmes.length > 0 && (
                                <button className="prototypeButton prototypeButtonSecondary" type="button" onClick={addMapping}><Plus size={15} />{i18n.t('Add data')}</button>
                            )}
                        </div>
                        {visibleMappings.length === 0 ? (
                            <EmptyState
                                title={i18n.t('No observed data mapped yet')}
                                detail={i18n.t('Add a programme and map the DHIS2 data elements its bulletin needs.')}
                                action={<button className="prototypeButton prototypeButtonSecondary" type="button" onClick={openWizard}><Plus size={15} />{i18n.t('Add programme')}</button>}
                            />
                        ) : (
                            <div className="prototypeTableWrap">
                                <table className="prototypeTable prototypeMappingTable">
                                    <thead><tr><th>{i18n.t('Role in the bulletin')}</th><th>{i18n.t('DHIS2 data element or indicator')}</th><th>{i18n.t('Aggregation')}</th><th>{i18n.t('State')}</th><th>{i18n.t('Used by')}</th><th aria-label={i18n.t('Actions')} /></tr></thead>
                                    <tbody>{visibleMappings.map((row) => (
                                        <tr key={row.id}>
                                            <td><input aria-label={i18n.t('Display name')} value={row.name || ''} onChange={(event) => updateMapping(row.id, { name: event.target.value })} /></td>
                                            <td>
                                                <input aria-label={i18n.t('DHIS2 data element or indicator')} value={row.dataElement || ''} placeholder={i18n.t('Choose or enter a data element')} onChange={(event) => updateMapping(row.id, { dataElement: event.target.value, state: event.target.value ? i18n.t('Mapped') : i18n.t('Not mapped') })} />
                                                {(row.alarmElement || row.threshold || row.predictionMedian) && <small className="prototypeLegacyDetail">{i18n.t('Legacy mapping fields preserved')}: {[row.alarmElement, row.threshold, row.predictionMedian].filter(Boolean).join(' · ')}</small>}
                                            </td>
                                            <td><select aria-label={i18n.t('Aggregation')} value={row.aggregation || 'Sum'} onChange={(event) => updateMapping(row.id, { aggregation: event.target.value })}><option>Sum</option><option>Average</option><option>{i18n.t('Last value')}</option></select></td>
                                            <td><StatusPill tone={row.dataElement ? 'success' : 'warning'}>{row.dataElement ? i18n.t('Mapped') : row.state || i18n.t('Not mapped')}</StatusPill></td>
                                            <td>{row.usedBy || i18n.t('Not used yet')}</td>
                                            <td><button className="prototypeIconButton prototypeDangerButton" type="button" aria-label={i18n.t('Remove {{name}}', { name: row.name })} onClick={() => updateConfig('mappings', config.mappings.filter((item) => item.id !== row.id))}><Trash2 size={15} /></button></td>
                                        </tr>
                                    ))}</tbody>
                                </table>
                            </div>
                        )}
                        <p className="prototypeFootnote">{i18n.t('The first three mappings are used by the status block; additional rows are available to templates.')}</p>
                    </section>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading">
                            <div><h2>{i18n.t('Climate data for bulletins, shared by all programmes')}</h2><p>{i18n.t('Map historical values, seasonal forecasts and outlook classes. A CHAP setup only provides its historical model inputs.')}</p></div>
                            <StatusPill>{i18n.t('Shared')}</StatusPill>
                        </div>
                        <div className="prototypeTableWrap">
                            <table className="prototypeTable prototypeClimateTable">
                                <thead><tr><th>{i18n.t('Variable')}</th><th>{i18n.t('Historical')}</th><th>{i18n.t('Seasonal forecast')}</th><th>{i18n.t('Outlook class')}</th><th>{i18n.t('Used by')}</th><th aria-label={i18n.t('Actions')} /></tr></thead>
                                <tbody>{config.climateVariables.map((variable) => (
                                    <tr key={variable.id}>
                                        <td><input aria-label={i18n.t('Variable name')} value={variable.name} onChange={(event) => updateClimate(variable.id, { name: event.target.value })} /><small>{variable.unit}</small></td>
                                        {['historical', 'forecast', 'outlook'].map((slot) => <td key={slot}><input aria-label={`${variable.name}, ${slot}`} value={variable[slot] || ''} placeholder={i18n.t('Choose…')} onChange={(event) => updateClimate(variable.id, { [slot]: event.target.value })} /></td>)}
                                        <td>{variable.usedBy || i18n.t('Not used yet')}</td>
                                        <td><button className="prototypeIconButton prototypeDangerButton" type="button" aria-label={i18n.t('Remove {{name}}', { name: variable.name })} onClick={() => updateConfig('climateVariables', config.climateVariables.filter((item) => item.id !== variable.id))}><Trash2 size={15} /></button></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                        <button className="prototypeTextButton" type="button" onClick={addClimateVariable}><Plus size={15} />{i18n.t('Add climate variable')}</button>
                    </section>
                </>
            )
        }

        if (section === 'setups') {
            return (
                <section className="prototypePanel">
                    <div className="prototypePanelHeading">
                        <div><h2>{i18n.t('Linked prediction setups')}</h2><p>{i18n.t('Setups and their model details come from CHAP. This preview keeps setup records local until the integration is provided.')}</p></div>
                        <button className="prototypeButton prototypeButtonPrimary" type="button" disabled={config.programmes.length === 0} onClick={() => {
                            setSetupDraft({ name: '', programme: config.programmes[0]?.id || '', model: '' })
                            setSetupOpen(true)
                        }}><Link2 size={16} />{i18n.t('Link a setup')}</button>
                    </div>
                    {config.setups.length === 0 ? (
                        <EmptyState icon={Cloud} title={i18n.t('No prediction setups linked')} detail={i18n.t('Create a programme first, then link its CHAP prediction setup when the service integration is available.')} action={<button className="prototypeButton prototypeButtonSecondary" type="button" onClick={openWizard}><Plus size={15} />{i18n.t('Add programme')}</button>} />
                    ) : (
                        <div className="prototypeSetupLayout">
                            <div className="prototypeSetupList">
                                {config.setups.map((setup) => <button key={setup.id} type="button" className={`prototypeSetupChoice ${currentSetup?.id === setup.id ? 'prototypeSetupChoiceActive' : ''}`} onClick={() => setSelectedSetupId(setup.id)}>
                                    <span><strong>{setup.name}</strong><small>{setup.programmeName || setup.programme} · {setup.model}</small></span><StatusPill tone="success">{setup.status}</StatusPill>
                                </button>)}
                            </div>
                            {currentSetup && <div className="prototypeSetupDetail">
                                <h3>{currentSetup.name}</h3>
                                <p className="prototypeEyebrow">{currentSetup.model || i18n.t('Model pending')} · {i18n.t('Prototype record')}</p>
                                <div className="prototypeDetailGrid">
                                    <div><small>{i18n.t('Programme')}</small><strong>{currentSetup.programmeName || currentSetup.programme}</strong></div>
                                    <div><small>{i18n.t('Period type and schedule')}</small><strong>{currentSetup.schedule}</strong></div>
                                    <div><small>{i18n.t('Organisation units')}</small><strong>{currentSetup.unit}</strong></div>
                                    <div><small>{i18n.t('Alert policy')}</small><strong>{currentSetup.alert}</strong></div>
                                </div>
                                <div className="prototypeInfo"><CircleAlert size={16} />{i18n.t('Read-only setup details and CHAP reachability will be populated by the later API integration.')}</div>
                            </div>}
                        </div>
                    )}
                    <div className="prototypeConnectionSummary"><span><span className="prototypeStatusDot" />{i18n.t('CHAP route integration pending')}</span><a href="#connections" onClick={(event) => { event.preventDefault(); window.location.hash = '/settings/connections' }}>{i18n.t('Connections')}</a></div>
                </section>
            )
        }

        if (section === 'actions') {
            const actions = config.actions[currentProgrammeId] || { language: 'English', alert: '', watch: '', normal: '' }
            return (
                <>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading">
                            <div><h2>{i18n.t('Recommended actions')}</h2><p>{i18n.t('Defaults appear in each bulletin. Officers can edit their own copy without changing this configuration.')}</p></div>
                            {config.programmes.length > 0 && <FormField label={i18n.t('Programme')}><select value={currentProgrammeId} onChange={(event) => setSelectedProgrammeId(event.target.value)}>{config.programmes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField>}
                        </div>
                        {config.programmes.length === 0 ? <EmptyState icon={CircleAlert} title={i18n.t('Add a programme to configure actions')} detail={i18n.t('Recommended actions are attached to a programme and its alert levels.')} action={<button className="prototypeButton prototypeButtonSecondary" type="button" onClick={openWizard}><Plus size={15} />{i18n.t('Add programme')}</button>} /> : <>
                            <div className="prototypeChoiceGroup prototypeLanguageChoice" role="group" aria-label={i18n.t('Language')}>
                                {['English', 'Chichewa'].map((language) => <button key={language} type="button" className={`prototypeChoice ${actions.language === language ? 'prototypeChoiceActive' : ''}`} onClick={() => updateAction('language', language)}>{language}</button>)}
                            </div>
                            <div className="prototypePlaceholderRow"><strong>{i18n.t('Insert placeholder')}:</strong>{['{district_name}', '{forecast_month}', '{peak_median}', '{threshold}'].map((placeholder) => <button key={placeholder} className="prototypeToken" type="button" onClick={() => updateAction('watch', `${actions.watch}${placeholder}`)}>{placeholder}</button>)}</div>
                            <div className="prototypeActionGrid">
                                {[
                                    ['alert', i18n.t('Alert · predicted median above the alarm threshold')],
                                    ['watch', i18n.t('Watch · action for districts approaching the threshold')],
                                    ['normal', i18n.t('Normal · within the expected range')],
                                ].map(([key, label]) => <FormField key={key} label={label} hint={!actions[key] && key === 'watch' ? i18n.t('No text yet. Add an action before this programme can be marked ready.') : ''}>
                                    <textarea rows={4} value={actions[key] || ''} onChange={(event) => updateAction(key, event.target.value)} placeholder={i18n.t('Write the recommended action')} />
                                </FormField>)}
                            </div>
                        </>}
                    </section>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading"><div><h2>{i18n.t('Access and workflow roles')}</h2><p>{i18n.t('Assign DHIS2 user roles or groups to the workflow roles.')}</p></div><ShieldCheck size={20} /></div>
                        <div className="prototypeTableWrap"><table className="prototypeTable">
                            <thead><tr><th>{i18n.t('Role')}</th><th>{i18n.t('Allows')}</th><th>{i18n.t('DHIS2 user roles or groups')}</th></tr></thead>
                            <tbody>{config.roles.map((role, index) => {
                                const legacyKey = ID_FIELDS_BY_ROLE[role.name]
                                const legacyIds = legacyKey ? (config.legacyRoles?.[legacyKey] || []) : []
                                return <tr key={role.name}>
                                    <td><strong>{role.name}</strong></td><td>{role.allows}</td>
                                    <td><input aria-label={`${role.name} ${i18n.t('DHIS2 user roles or groups')}`} value={role.group} placeholder={i18n.t('Select roles or groups')} onChange={(event) => updateConfig('roles', config.roles.map((item, rowIndex) => rowIndex === index ? { ...item, group: event.target.value } : item))} />
                                        {legacyIds.length > 0 && <small className="prototypeLegacyDetail">{i18n.t('Migrated')}: {legacyIds.map((id) => roleNames.get(id) || id).join(', ')}</small>}
                                    </td>
                                </tr>
                            })}</tbody>
                        </table></div>
                        {(config.legacyRoles?.distribution || []).length > 0 && <div className="prototypeLegacyRoleNote"><strong>{i18n.t('Existing distribution access')}</strong><span>{i18n.t('These legacy role IDs are preserved but not assigned to a new workflow role.')}</span><small>{config.legacyRoles.distribution.map((id) => roleNames.get(id) || id).join(', ')}</small></div>}
                        <label className="prototypeCheckboxLine"><input type="checkbox" checked={config.requireDifferentCertifier} onChange={(event) => updateConfig('requireDifferentCertifier', event.target.checked)} /><span><strong>{i18n.t('The certifier must not be the person who generated the bulletin.')}</strong><small>{i18n.t('This rule is a prototype setting; enforcement requires the API integration.')}</small></span></label>
                        {rolesError && <p className="prototypeFootnote">{i18n.t('DHIS2 roles could not be loaded. Existing role IDs remain visible above.')}</p>}
                    </section>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading"><div><h2>{i18n.t('General')}</h2><p>{i18n.t('Set defaults used in newly generated bulletins.')}</p></div><Settings2 size={19} /></div>
                        <div className="prototypeFormGrid">
                            <FormField label={i18n.t('Bulletin title prefix')}><input value={config.general.titlePrefix} onChange={(event) => updateConfig('general', { ...config.general, titlePrefix: event.target.value })} /></FormField>
                            <FormField label={i18n.t('Bulletin display icon')}><input value={config.general.displayIcon} onChange={(event) => updateConfig('general', { ...config.general, displayIcon: event.target.value })} /></FormField>
                        </div>
                    </section>
                </>
            )
        }

        if (section === 'templates') {
            const saveTemplate = (event) => {
                event.preventDefault()
                if (!templateDraft?.name.trim()) return
                const programme = config.programmes.find((item) => item.id === templateDraft.programmeId)
                updateConfig('templates', [...config.templates, {
                    id: newId(),
                    name: templateDraft.name.trim(),
                    programme: programme?.name || i18n.t('Unassigned'),
                    programmeId: templateDraft.programmeId,
                    editor: templateDraft.editor,
                    level: templateDraft.level,
                    version: 'v1',
                    status: 'Draft',
                    recipients: i18n.t('No default list'),
                }])
                setTemplateDraft(null)
            }
            return (
                <>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading">
                            <div><h2>{i18n.t('Bulletin templates')}</h2><p>{i18n.t('Every published version is kept. A bulletin keeps the version it was built from.')}</p></div>
                            <div className="prototypeButtonGroup">
                                <button className="prototypeButton prototypeButtonSecondary" type="button" onClick={() => setTemplateDraft({ name: '', programmeId: config.programmes[0]?.id || '', editor: 'Builder', level: i18n.t('Officer selects level') })}><FilePlus2 size={16} />{i18n.t('New template in builder')}</button>
                                <button className="prototypeButton prototypeButtonSecondary" type="button" onClick={() => setTemplateDraft({ name: '', programmeId: config.programmes[0]?.id || '', editor: 'Code', level: i18n.t('Prediction setup level only') })}><FileCode2 size={16} />{i18n.t('New template as code')}</button>
                            </div>
                        </div>
                        {config.templates.length === 0 ? <EmptyState title={i18n.t('No templates yet')} detail={i18n.t('Create a template after adding a programme. Template builder and version storage are part of the future API integration.')} action={config.programmes.length === 0 ? <button className="prototypeButton prototypeButtonSecondary" type="button" onClick={openWizard}><Plus size={15} />{i18n.t('Add programme')}</button> : null} /> : <div className="prototypeTableWrap"><table className="prototypeTable">
                            <thead><tr><th>{i18n.t('Template')}</th><th>{i18n.t('Programme')}</th><th>{i18n.t('Edited in')}</th><th>{i18n.t('Level')}</th><th>{i18n.t('Version')}</th><th>{i18n.t('State')}</th><th>{i18n.t('Actions')}</th></tr></thead>
                            <tbody>{config.templates.map((template) => <tr key={template.id}>
                                <td><strong>{template.name}</strong><small className="prototypeCellNote">{i18n.t('Recipients')}: {template.recipients}</small></td><td>{template.programme}</td><td>{template.editor}</td><td>{template.level}</td><td>{template.version}</td><td><StatusPill tone={template.status === 'Active' ? 'success' : 'neutral'}>{template.status}</StatusPill></td>
                                <td><button className="prototypeTextButton" type="button" onClick={() => setNotice(i18n.t('Template editing will be connected to the template API later.'))}>{i18n.t('Preview')}</button><button className="prototypeTextButton" type="button" onClick={() => setNotice(i18n.t('Template editing will be connected to the template API later.'))}>{i18n.t('Edit')}</button></td>
                            </tr>)}</tbody>
                        </table></div>}
                        {templateDraft && <form className="prototypeInlineForm" onSubmit={saveTemplate}>
                            <div className="prototypePanelHeading"><h3>{templateDraft.editor === 'Code' ? i18n.t('New code template') : i18n.t('New template in builder')}<button className="prototypeIconButton" type="button" aria-label={i18n.t('Close')} onClick={() => setTemplateDraft(null)}><X size={16} /></button></h3></div>
                            <div className="prototypeFormGrid"><FormField label={i18n.t('Name')}><input required value={templateDraft.name} onChange={(event) => setTemplateDraft({ ...templateDraft, name: event.target.value })} /></FormField><FormField label={i18n.t('Programme')}><select value={templateDraft.programmeId} onChange={(event) => setTemplateDraft({ ...templateDraft, programmeId: event.target.value })}><option value="">{i18n.t('Choose…')}</option>{config.programmes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField></div>
                            <div className="prototypeModalActions"><button className="prototypeButton prototypeButtonSecondary" type="button" onClick={() => setTemplateDraft(null)}>{i18n.t('Cancel')}</button><button className="prototypeButton prototypeButtonPrimary" type="submit">{i18n.t('Create draft')}</button></div>
                        </form>}
                    </section>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading"><div><h2>{i18n.t('Upload a template')}</h2><p>{i18n.t('HTML template files will be validated and versioned when the API integration is available.')}</p></div><Upload size={19} /></div>
                        <label className="prototypeUpload"><Upload size={19} /><span>{uploadName || i18n.t('Choose an HTML file')}</span><input type="file" accept=".html,text/html" onChange={(event) => setUploadName(event.target.files?.[0]?.name || '')} /></label>
                        {uploadName && <p className="prototypeInfo"><CircleAlert size={16} />{i18n.t('{{name}} is selected locally; it has not been uploaded.', { name: uploadName })}</p>}
                    </section>
                </>
            )
        }

        if (section === 'connections') {
            return (
                <>
                    <section className="prototypePanel">
                        <div className="prototypePanelHeading"><div><h2>{i18n.t('Connections')}</h2><p>{i18n.t('This screen is ready for DHIS2 route integration. Addresses, credentials and route tests are not available in this UI-only prototype.')}</p></div><Link2 size={20} /></div>
                        {['CHAP', 'CAPS'].map((service) => <article className="prototypeConnectionCard" key={service}>
                            <div className="prototypeConnectionTitle"><div><h3>{service}</h3><p>{service === 'CHAP' ? i18n.t('Prediction setups, forecasts and alert decisions') : i18n.t('Certified bulletins and delivery status')}</p></div><StatusPill>{i18n.t('Integration pending')}</StatusPill></div>
                            <div className="prototypeConnectionFields"><div><small>{i18n.t('DHIS2 route code')}</small><code>{service.toLowerCase()}</code></div><div><small>{i18n.t('Called as')}</small><code>/api/routes/{service.toLowerCase()}/run/…</code></div></div>
                            <p className="prototypeFootnote"><ShieldCheck size={15} />{i18n.t('External service credentials must remain in the DHIS2 route and must never be stored in this app.')}</p>
                        </article>)}
                    </section>
                    <div className="prototypeInfo"><CircleAlert size={16} />{i18n.t('The API contract and route-authority requirements will be provided before these controls are connected.')}</div>
                </>
            )
        }
        return null
    }

    const wizardStepNames = ['Basics', 'Setup or observed data', 'Actions', 'Template', 'Recipients', 'Ready']
    const nextWizardStep = () => setWizardStep((step) => Math.min(step + 1, wizardStepNames.length - 1))

    return (
        <main className="prototypeSettings">
            <header className="prototypeSettingsHeader">
                <div>
                    <h1>{i18n.t('Bulletin configuration')}</h1>
                    <p>{i18n.t('Configure programmes, prediction setups, observed data, actions, roles and templates for future bulletins.')}</p>
                </div>
                <div className="prototypeSaveArea">
                    <span className={`prototypeSaveState ${isDirty ? 'prototypeSaveStateDirty' : ''}`} role="status" aria-live="polite">
                        <span className="prototypeStatusDot" />{isDirty ? i18n.t('Unsaved changes') : i18n.t('No unsaved changes')}
                    </span>
                    <button className="prototypeButton prototypeButtonPrimary" type="button" disabled={!isDirty || !canConfigure} onClick={handleSave}>{i18n.t('Save configuration')}</button>
                </div>
            </header>
            {notice && <div className="prototypeNotice" role="status"><Check size={16} />{notice}<button type="button" aria-label={i18n.t('Dismiss')} onClick={() => setNotice('')}><X size={15} /></button></div>}
            {settingsError && settingsErrorCode !== 404 && <AlertBar critical>{i18n.t('Could not read the existing settings. The prototype is using empty defaults; migrated values may be unavailable.')}</AlertBar>}
            {rolesError && <AlertBar warning>{i18n.t('Could not load DHIS2 roles. Existing role IDs remain visible where available.')}</AlertBar>}
            {rolesLoading && isInitialized && <span className="prototypeFootnote">{i18n.t('Loading DHIS2 roles…')}</span>}
            <nav className="prototypeTabs" aria-label={i18n.t('Settings sections')}>
                {SETTINGS_SECTIONS.map((item) => <a key={item.id} href={`#/settings/${item.id}`} className={item.id === section ? 'prototypeTab prototypeTabActive' : 'prototypeTab'} aria-current={item.id === section ? 'page' : undefined}>{item.label}</a>)}
            </nav>
            {section === 'programmes' && config.programmes.length > 0 && <div className="prototypeProgrammeStatus">
                <span><strong>{config.programmes.filter((item) => item.active).length} {i18n.t('active programmes')}</strong></span>
                {config.programmes.filter((item) => item.readiness !== 'Ready' && item.active).slice(0, 2).map((item) => <span key={item.id}>· {item.name}: {item.readiness}</span>)}
                <a href="#/settings/programmes">{i18n.t('All programmes')}</a>
            </div>}
            <div className="prototypeSettingsContent">{tabContent()}</div>
            <footer className="prototypePrototypeFootnote"><span><CircleAlert size={14} />{i18n.t('Prototype preview only · No new settings are written to DHIS2.')}</span>{settingsData?.dataStore && <span>{i18n.t('Existing configuration loaded for migration preview')}</span>}</footer>

            {wizardOpen && <PrototypeModal title={editingProgrammeId ? i18n.t('Edit programme') : i18n.t('Add programme')} wide onClose={() => setWizardOpen(false)}>
                <div className="prototypeWizardProgress">
                    {wizardStepNames.map((name, index) => <div key={name} className={index === wizardStep ? 'prototypeWizardStep prototypeWizardStepCurrent' : index < wizardStep ? 'prototypeWizardStep prototypeWizardStepDone' : 'prototypeWizardStep'}><span>{index < wizardStep ? <Check size={14} /> : index + 1}</span><small>{i18n.t(name)}</small></div>)}
                </div>
                <div className="prototypeWizardBody">
                    {wizardStep === 0 && <div className="prototypeFormGrid">
                        <FormField label={i18n.t('Programme name')}><input autoFocus required value={wizardDraft.name} onChange={(event) => setWizardDraft({ ...wizardDraft, name: event.target.value })} placeholder={i18n.t('e.g. Malaria')} /></FormField>
                        <FormField label={i18n.t('Reporting period')}><select value={wizardDraft.cadence} onChange={(event) => setWizardDraft({ ...wizardDraft, cadence: event.target.value })}><option>Monthly</option><option>Weekly</option><option>Quarterly</option><option>Annual</option></select></FormField>
                        <FormField label={i18n.t('Programme Officer group')} hint={i18n.t('DHIS2 group integration will be connected later.')}><input value={wizardDraft.officerGroup} onChange={(event) => setWizardDraft({ ...wizardDraft, officerGroup: event.target.value })} placeholder={i18n.t('Choose a group')} /></FormField>
                    </div>}
                    {wizardStep === 1 && <div className="prototypeWizardOptionGroup">
                        <h3>{i18n.t('What data does this programme use?')}</h3>
                        <label className="prototypeRadioCard"><input type="radio" name="source" value="routine" checked={wizardDraft.dataSource === 'routine'} onChange={() => setWizardDraft({ ...wizardDraft, dataSource: 'routine' })} /><span><strong>{i18n.t('Observed data')}</strong><small>{i18n.t('Use routine DHIS2 data elements and indicators.')}</small></span></label>
                        <label className="prototypeRadioCard"><input type="radio" name="source" value="prediction" checked={wizardDraft.dataSource === 'prediction'} onChange={() => setWizardDraft({ ...wizardDraft, dataSource: 'prediction' })} /><span><strong>{i18n.t('CHAP prediction setup')}</strong><small>{i18n.t('Link an existing CHAP setup after the service API is configured.')}</small></span></label>
                        <div className="prototypeInfo"><CircleAlert size={16} />{i18n.t('The selected source can be configured later in Observed data mapping or Prediction setups.')}</div>
                    </div>}
                    {wizardStep === 2 && <FormField label={i18n.t('Default recommended action')} hint={i18n.t('You can define Alert, Watch and Normal actions in Actions and roles later.')}><textarea rows={5} value={wizardDraft.actionText} onChange={(event) => setWizardDraft({ ...wizardDraft, actionText: event.target.value })} placeholder={i18n.t('Write an optional starting action')} /></FormField>}
                    {wizardStep === 3 && <FormField label={i18n.t('Template name')} hint={i18n.t('Optional. You can create templates from the Templates section later.')}><input value={wizardDraft.templateName} onChange={(event) => setWizardDraft({ ...wizardDraft, templateName: event.target.value })} placeholder={i18n.t('e.g. Monthly malaria bulletin')} /></FormField>}
                    {wizardStep === 4 && <FormField label={i18n.t('Default recipient list')} hint={i18n.t('Optional. Recipient lists can be managed separately.')}><input value={wizardDraft.recipientsName} onChange={(event) => setWizardDraft({ ...wizardDraft, recipientsName: event.target.value })} placeholder={i18n.t('e.g. National programme')} /></FormField>}
                    {wizardStep === 5 && <div className="prototypeWizardReady"><span className="prototypeReadyIcon"><Check size={22} /></span><h3>{i18n.t('{{name}} is ready to add', { name: wizardDraft.name || i18n.t('Your programme') })}</h3><p>{i18n.t('You can continue setup in each section. This prototype keeps the new programme in this browser session only.')}</p><dl><div><dt>{i18n.t('Period')}</dt><dd>{wizardDraft.cadence}</dd></div><div><dt>{i18n.t('Data source')}</dt><dd>{wizardDraft.dataSource === 'prediction' ? i18n.t('CHAP prediction setup') : i18n.t('Observed data')}</dd></div></dl></div>}
                </div>
                <div className="prototypeModalActions">
                    <button className="prototypeButton prototypeButtonSecondary" type="button" onClick={() => wizardStep === 0 ? setWizardOpen(false) : setWizardStep((step) => step - 1)}>{wizardStep === 0 ? i18n.t('Cancel') : <><ArrowLeft size={15} />{i18n.t('Back')}</>}</button>
                    {wizardStep < wizardStepNames.length - 1
                        ? <button className="prototypeButton prototypeButtonPrimary" type="button" disabled={wizardStep === 0 && !wizardDraft.name.trim()} onClick={nextWizardStep}>{i18n.t('Continue')}<ArrowRight size={15} /></button>
                        : <button className="prototypeButton prototypeButtonPrimary" type="button" disabled={!wizardDraft.name.trim()} onClick={finishWizard}>{i18n.t('Add programme')}<Check size={15} /></button>}
                </div>
            </PrototypeModal>}

            {setupOpen && <PrototypeModal title={i18n.t('Link a prediction setup')} onClose={() => setSetupOpen(false)}>
                <form onSubmit={addSetup}>
                    <div className="prototypeModalBody prototypeFormStack">
                        <FormField label={i18n.t('Setup name')}><input required autoFocus value={setupDraft.name} onChange={(event) => setSetupDraft({ ...setupDraft, name: event.target.value })} /></FormField>
                        <FormField label={i18n.t('Programme')}><select required value={setupDraft.programme} onChange={(event) => setSetupDraft({ ...setupDraft, programme: event.target.value })}><option value="">{i18n.t('Choose…')}</option>{config.programmes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField>
                        <FormField label={i18n.t('Model')}><input value={setupDraft.model} onChange={(event) => setSetupDraft({ ...setupDraft, model: event.target.value })} placeholder={i18n.t('Loaded from CHAP later')} /></FormField>
                        <p className="prototypeFootnote">{i18n.t('This creates a local prototype record only; it does not call CHAP.')}</p>
                    </div>
                    <div className="prototypeModalActions"><button className="prototypeButton prototypeButtonSecondary" type="button" onClick={() => setSetupOpen(false)}>{i18n.t('Cancel')}</button><button className="prototypeButton prototypeButtonPrimary" type="submit">{i18n.t('Add setup')}</button></div>
                </form>
            </PrototypeModal>}
        </main>
    )
}

export const PrototypeWorkspacePage = ({ type }) => {
    const [lists, setLists] = useState(initialPrototypeConfig.recipients)
    const [draftName, setDraftName] = useState('')
    const [selectedList, setSelectedList] = useState('')
    const [saved, setSaved] = useState(false)

    if (type === 'predictions') {
        return <main className="prototypeDirectory">
            <header><div><h1>{i18n.t('Predictions')}</h1><p>{i18n.t('View prediction runs, alerts and decisions from connected prediction services.')}</p></div><StatusPill>{i18n.t('Integration pending')}</StatusPill></header>
            <section className="prototypePanel"><EmptyState icon={Cloud} title={i18n.t('Predictions will appear here')} detail={i18n.t('The CHAP route integration will populate prediction runs and alerts after the API contract is provided.')} action={<a className="prototypeButton prototypeButtonSecondary" href="#/settings/connections">{i18n.t('View connections')}</a>} /></section>
        </main>
    }

    const selected = lists.find((item) => item.id === selectedList) || lists[0]
    const addList = (event) => {
        event.preventDefault()
        if (!draftName.trim()) return
        const list = { id: newId(), name: draftName.trim(), count: i18n.t('New list · no recipients'), channels: [] }
        setLists((current) => [...current, list])
        setSelectedList(list.id)
        setDraftName('')
        setSaved(false)
    }

    return <main className="prototypeDirectory">
        <header><div><h1>{i18n.t('Recipient lists')}</h1><p>{i18n.t('Who receives bulletins and on which channel. Lists are managed separately from Settings; CAPS handles delivery.')}</p></div><button className="prototypeButton prototypeButtonPrimary" type="button" onClick={() => document.getElementById('recipient-list-name')?.focus()}><Plus size={16} />{i18n.t('New list')}</button></header>
        <div className="prototypeRecipientLayout">
            <section className="prototypePanel prototypeRecipientList">
                <h2>{i18n.t('Lists')}</h2>
                {lists.map((list) => <button type="button" key={list.id} className={`prototypeRecipientChoice ${selected?.id === list.id ? 'prototypeRecipientChoiceActive' : ''}`} onClick={() => { setSelectedList(list.id); setSaved(false) }}><strong>{list.name}</strong><small>{list.count}</small></button>)}
                <form className="prototypeAddListForm" onSubmit={addList}><label htmlFor="recipient-list-name">{i18n.t('New list name')}</label><input id="recipient-list-name" value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder={i18n.t('List name')} /><button className="prototypeButton prototypeButtonSecondary" type="submit" disabled={!draftName.trim()}><Plus size={15} />{i18n.t('Create list')}</button></form>
            </section>
            <section className="prototypePanel">
                {selected ? <>
                    <div className="prototypePanelHeading"><div><h2>{selected.name}</h2><p>{selected.count}</p></div><button className="prototypeButton prototypeButtonPrimary" type="button" onClick={() => setSaved(true)}>{saved ? <><Check size={15} />{i18n.t('Saved this session')}</> : i18n.t('Save list')}</button></div>
                    <p className="prototypeInfo"><UsersRound size={16} />{i18n.t('Recipient records, DHIS2 groups and delivery preferences will be connected when the API is available.')}</p>
                    <div className="prototypeChannelList">{['Email', 'WhatsApp', 'SMS (summary + link)', 'DHIS2 message'].map((channel) => <label key={channel}><input type="checkbox" checked={selected.channels.includes(channel)} onChange={(event) => {
                        setLists((current) => current.map((item) => item.id === selected.id ? { ...item, channels: event.target.checked ? [...item.channels, channel] : item.channels.filter((value) => value !== channel) } : item))
                        setSaved(false)
                    }} />{channel}</label>)}</div>
                    <EmptyState icon={UsersRound} title={i18n.t('No recipients added yet')} detail={i18n.t('Import from a DHIS2 user group or add external contacts after the recipient API is connected.')} />
                </> : <EmptyState icon={UsersRound} title={i18n.t('Create your first recipient list')} detail={i18n.t('Lists can be selected as defaults by bulletin templates.')} />}
            </section>
        </div>
        <footer className="prototypePrototypeFootnote"><span><CircleAlert size={14} />{i18n.t('Prototype preview only · Changes are session-only.')}</span></footer>
    </main>
}

export default SettingsPage
