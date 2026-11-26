import { initialPrototypeConfig, migrateLegacySettings } from './settingsPrototypeData'

describe('migrateLegacySettings', () => {
    it('keeps the prototype empty when there is no compatible programme data', () => {
        const migrated = migrateLegacySettings(null)

        expect(migrated.programmes).toEqual([])
        expect(migrated.mappings).toEqual([])
        expect(migrated.general).toEqual(initialPrototypeConfig.general)
    })

    it('maps existing bulletin settings without discarding legacy mapping values', () => {
        const migrated = migrateLegacySettings({
            titlePrefix: 'Health bulletin',
            displayIcon: 'health.svg',
            mapping: [{
                id: 'legacy-map',
                displayName: 'Malaria',
                dataElement: 'cases-id',
                alarmElement: 'alarm-id',
                threshold: 'threshold-id',
                predictionMedian: 'median-id',
                predictionLowerBound: 'low-id',
                predictionUpperBound: 'high-id',
            }],
            rainfallDataElement: 'rain-id',
            rainfallForecast: 'rain-forecast-id',
            rainfallForecastClass: 'rain-class-id',
            generationRoles: ['officer-group'],
            reviewRoles: ['reviewer-group'],
            configRoles: ['admin-group'],
            distributionRoles: ['distribution-group'],
        })

        expect(migrated.general).toEqual({
            titlePrefix: 'Health bulletin',
            displayIcon: 'health.svg',
        })
        expect(migrated.mappings[0]).toMatchObject({
            name: 'Malaria',
            dataElement: 'cases-id',
            alarmElement: 'alarm-id',
            threshold: 'threshold-id',
            predictionMedian: 'median-id',
            predictionLowerBound: 'low-id',
            predictionUpperBound: 'high-id',
        })
        expect(migrated.climateVariables[0]).toMatchObject({
            historical: 'rain-id',
            forecast: 'rain-forecast-id',
            outlook: 'rain-class-id',
        })
        expect(migrated.legacyRoles).toEqual({
            administrator: ['admin-group'],
            programmeOfficer: ['officer-group'],
            reviewer: ['reviewer-group'],
            distribution: ['distribution-group'],
        })
        expect(migrated.roles.find((role) => role.name === 'Programme Manager').group).toBe('')
    })
})
