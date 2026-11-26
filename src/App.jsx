import React from 'react'
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import i18n from '@dhis2/d2-i18n'
import classes from './App.module.css'
import shell from './AppShell.module.css'
import './theme/fonts.css'
import { applyBulletinTokens } from './theme/tokens'
import HomePage from './Pages/home'
import BulletinForm from './Pages/newBulletin'
import BulletinPreview from './Pages/bulletinPreview'
import SettingsPage, { PrototypeWorkspacePage, SETTINGS_SECTIONS } from './Pages/setting'
import { AccessProvider, useAccess } from './context/AccessContext'
import {
    Activity,
    Archive,
    HeartPulse,
    Home,
    PanelLeftClose,
    PanelLeftOpen,
    Settings,
    UsersRound,
} from 'lucide-react'

const MyApp = () => {
    const { loading, canDraft, canConfigure } = useAccess()
    const location = useLocation()
    const isSettingsRoute = location.pathname.startsWith('/settings')
    const [isNavigationVisible, setIsNavigationVisible] = React.useState(
        () =>
            typeof window === 'undefined' ||
            !window.matchMedia ||
            !window.matchMedia('(max-width: 700px)').matches
    )

    // Hold gated routes until access resolves, otherwise a permitted user
    // reloading the URL would be bounced to Home mid-query.
    const gate = (allowed, element) => {
        if (loading) {
            return null
        }
        return allowed ? element : <Navigate to="/" replace />
    }

    return (
        <div className={shell.container}>
            <aside
                id="primary-navigation"
                className={`${shell.sidebar} ${!isNavigationVisible ? shell.sidebarHidden : ''}`}
                aria-hidden={!isNavigationVisible}
            >
                <div className={shell.brand}>
                    <span className={shell.brandMark}>
                        <HeartPulse size={19} />
                    </span>
                    <span className={shell.brandName}>
                        {i18n.t('Climate & Health Bulletin')}
                        <span>{i18n.t('Ministry of Health, Malawi')}</span>
                    </span>
                </div>

                <nav className={shell.primaryNav} aria-label={i18n.t('Main navigation')}>
                    <NavLink
                        to="/"
                        end
                        className={({ isActive }) =>
                            isActive ? `${shell.navItem} ${shell.navItemActive}` : shell.navItem
                        }
                        tabIndex={isNavigationVisible ? 0 : -1}
                    >
                        <Home className={shell.navIcon} />
                        <span>{i18n.t('Home')}</span>
                    </NavLink>
                    <NavLink
                        to="/predictions"
                        className={({ isActive }) =>
                            isActive ? `${shell.navItem} ${shell.navItemActive}` : shell.navItem
                        }
                        tabIndex={isNavigationVisible ? 0 : -1}
                    >
                        <Activity className={shell.navIcon} />
                        <span>{i18n.t('Predictions')}</span>
                    </NavLink>
                    <NavLink
                        to="/archived-bulletins"
                        className={({ isActive }) =>
                            isActive ? `${shell.navItem} ${shell.navItemActive}` : shell.navItem
                        }
                        tabIndex={isNavigationVisible ? 0 : -1}
                    >
                        <Archive className={shell.navIcon} />
                        <span>{i18n.t('Archive')}</span>
                    </NavLink>
                    <NavLink
                        to="/recipients"
                        className={({ isActive }) =>
                            isActive ? `${shell.navItem} ${shell.navItemActive}` : shell.navItem
                        }
                        tabIndex={isNavigationVisible ? 0 : -1}
                    >
                        <UsersRound className={shell.navIcon} />
                        <span>{i18n.t('Recipient lists')}</span>
                    </NavLink>

                    {canConfigure && (
                        <>
                            <NavLink
                                to="/settings/programmes"
                                className={({ isActive }) =>
                                    isSettingsRoute ? `${shell.navItem} ${shell.navItemActive}` : shell.navItem
                                }
                                tabIndex={isNavigationVisible ? 0 : -1}
                            >
                                <Settings className={shell.navIcon} />
                                <span>{i18n.t('Settings')}</span>
                            </NavLink>
                            {isSettingsRoute && (
                                <div className={shell.navSubnav} aria-label={i18n.t('Settings sections')}>
                                    {SETTINGS_SECTIONS.map((section) => (
                                        <NavLink
                                            key={section.id}
                                            to={`/settings/${section.id}`}
                                            end
                                            className={({ isActive }) =>
                                                isActive
                                                    ? `${shell.navSubItem} ${shell.navSubItemActive}`
                                                    : shell.navSubItem
                                            }
                                            tabIndex={isNavigationVisible ? 0 : -1}
                                        >
                                            {section.label}
                                        </NavLink>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </nav>
                <div className={shell.sidebarProfile}>
                    <span className={shell.sidebarProfileMark}>DH</span>
                    <span>{i18n.t('Signed in through DHIS2')}<small>{i18n.t('Account details from your instance')}</small></span>
                </div>
            </aside>

            <button
                type="button"
                className={`${shell.navigationToggle} ${isNavigationVisible ? shell.navigationToggleOpen : ''}`}
                onClick={() => setIsNavigationVisible((visible) => !visible)}
                aria-controls="primary-navigation"
                aria-expanded={isNavigationVisible}
                aria-label={isNavigationVisible ? i18n.t('Hide navigation') : i18n.t('Show navigation')}
                title={isNavigationVisible ? i18n.t('Hide navigation') : i18n.t('Show navigation')}
            >
                {isNavigationVisible ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
            </button>

            <div className={`${shell.appMain} ${!isNavigationVisible ? shell.appMainExpanded : ''}`}>
                <Routes>
                    <Route path="/" element={<HomePage style={classes} />} />
                    <Route path="/archived-bulletins" element={<HomePage style={classes} />} />
                    <Route path="/predictions" element={<PrototypeWorkspacePage type="predictions" />} />
                    <Route path="/recipients" element={<PrototypeWorkspacePage type="recipients" />} />
                    <Route path="/new-bulletin" element={gate(canDraft, <BulletinForm style={classes} />)} />
                    <Route path="/edit-bulletin/:id" element={gate(canDraft, <BulletinForm style={classes} />)} />
                    <Route path="/bulletin/:id" element={<BulletinPreview style={classes} />} />
                    <Route
                        path="/settings"
                        element={gate(canConfigure, <Navigate to="/settings/programmes" replace />)}
                    />
                    <Route path="/settings/:section" element={gate(canConfigure, <SettingsPage />)} />
                </Routes>
            </div>
        </div>
    )
}

const App = () => {
    // Publishes the bulletin palette as custom properties, so the stylesheet and
    // the chart components read the same values.
    React.useEffect(() => {
        applyBulletinTokens()
    }, [])

    return (
        <HashRouter>
            <AccessProvider>
                <MyApp />
            </AccessProvider>
        </HashRouter>
    )
}

export default App
