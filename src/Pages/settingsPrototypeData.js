export const initialPrototypeConfig = {
    programmes: [],
    setups: [],
    mappings: [],
    climateVariables: [
        { id: 'rainfall', name: 'Rainfall', unit: 'mm', historical: '', forecast: '', outlook: '', usedBy: 'Not used yet' },
        { id: 'temperature', name: 'Temperature', unit: '°C', historical: '', forecast: '', outlook: '', usedBy: 'Not used yet' },
    ],
    actions: {},
    templates: [],
    roles: [
        { name: 'Administrator', allows: 'Change configuration', group: '' },
        { name: 'Programme Officer', allows: 'View predictions and alerts, generate and edit bulletins, submit for review', group: '' },
        { name: 'Reviewer-certifier', allows: 'Review, send back and certify', group: '' },
        { name: 'Programme Manager', allows: 'Approve or decline CHAP alerts', group: '' },
    ],
    recipients: [],
    general: { titlePrefix: 'Climate & Health Bulletin', displayIcon: 'moh-malawi-logo.png' },
    requireDifferentCertifier: true,
}

export const migrateLegacySettings = (settings) => {
    const legacy = settings && typeof settings === 'object' ? settings : {}
    const config = {
        ...initialPrototypeConfig,
        general: {
            titlePrefix: legacy.titlePrefix || initialPrototypeConfig.general.titlePrefix,
            displayIcon: legacy.displayIcon || initialPrototypeConfig.general.displayIcon,
        },
        mappings: Array.isArray(legacy.mapping) && legacy.mapping.length > 0
            ? legacy.mapping.map((item, index) => ({
                id: item.id || `legacy-${index}`,
                name: item.displayName || `Existing mapping ${index + 1}`,
                dataElement: item.dataElement || '',
                alarmElement: item.alarmElement || '',
                threshold: item.threshold || '',
                predictionMedian: item.predictionMedian || '',
                predictionLowerBound: item.predictionLowerBound || '',
                predictionUpperBound: item.predictionUpperBound || '',
                predictionQuartileLow: item.predictionQuartileLow || '',
                predictionQuartileHigh: item.predictionQuartileHigh || '',
                aggregation: 'Sum',
                state: 'Migrated from existing settings',
                usedBy: 'Existing bulletin mapping',
            }))
            : [],
        climateVariables: initialPrototypeConfig.climateVariables.map((variable) => {
            const key = variable.id === 'rainfall' ? 'rainfallDataElement' : 'temperatureDataElement'
            const forecastKey = variable.id === 'rainfall' ? 'rainfallForecast' : 'temperatureForecast'
            const outlookKey = variable.id === 'rainfall' ? 'rainfallForecastClass' : 'temperatureForecastClass'
            return {
                ...variable,
                historical: legacy[key] || '',
                forecast: legacy[forecastKey] || '',
                outlook: legacy[outlookKey] || '',
            }
        }),
        legacyRoles: {
            administrator: Array.isArray(legacy.configRoles) ? legacy.configRoles : [],
            programmeOfficer: Array.isArray(legacy.generationRoles) ? legacy.generationRoles : [],
            reviewer: Array.isArray(legacy.reviewRoles) ? legacy.reviewRoles : [],
            distribution: Array.isArray(legacy.distributionRoles) ? legacy.distributionRoles : [],
        },
    }

    return config
}
