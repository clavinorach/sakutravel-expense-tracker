import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Picker } from '@react-native-picker/picker';
import { getUserSettings, updateUserSettings } from '../../database';
import { availableCurrencies } from '../../services/exchangeRate';

export default function SettingsScreen() {
    const [currency, setCurrency] = useState('IDR');
    const [budget, setBudget] = useState('0');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState(false);
    useFocusEffect(React.useCallback(() => {
        let active = true;
        setLoading(true);
        setLoadError(false);
        getUserSettings().then(settings => {
            if (active) { setCurrency(settings.home_currency); setBudget(String(settings.travel_budget)); }
        }).catch(() => {
            if (active) setLoadError(true);
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, []));
    async function save() {
        const value = Number(budget);
        if (saving || !budget.trim() || !Number.isFinite(value) || value < 0) {
            Alert.alert('Invalid budget', 'Enter a non-negative number in the selected home currency.');
            return;
        }
        setSaving(true);
        try {
            await updateUserSettings({ home_currency: currency, travel_budget: value });
            Alert.alert('Saved', 'Budget and home currency updated.');
        } catch {
            Alert.alert('Error', 'Settings could not be saved.');
        } finally { setSaving(false); }
    }
    if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
    if (loadError) return <Text style={{ padding: 20 }}>Settings could not be loaded.</Text>;
    return (
        <View style={styles.container}>
            <Text style={styles.label}>Home Currency</Text>
            <View style={styles.picker}>
                <Picker selectedValue={currency} onValueChange={setCurrency}>
                    {availableCurrencies.map(code => <Picker.Item key={code} label={code} value={code} />)}
                </Picker>
            </View>
            <Text style={styles.label}>Travel Budget ({currency})</Text>
            <TextInput style={styles.input} keyboardType="decimal-pad" value={budget} onChangeText={setBudget} />
            <Text style={styles.note}>Conversions use fixed, illustrative demo rates, not current market rates. Enter the budget in your selected home currency.</Text>
            <Button title={saving ? 'Saving...' : 'Save Settings'} onPress={save} disabled={saving} />
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: 'white' },
    label: { fontSize: 16, color: '#34495e', marginTop: 15, marginBottom: 5, fontWeight: '500' },
    input: { borderWidth: 1, borderColor: '#bdc3c7', padding: 12, borderRadius: 8, marginBottom: 20, fontSize: 16 },
    picker: { borderWidth: 1, borderColor: '#bdc3c7', borderRadius: 8, marginBottom: 10 },
    note: { color: '#64748b', marginBottom: 18, lineHeight: 20 },
});
