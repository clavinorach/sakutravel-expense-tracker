import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Picker } from '@react-native-picker/picker';
import { addTransaction, updateTransaction, getTransaction, getUserSettings } from '../database';
import { convertAmount, formatCurrencyAmount, availableCurrencies } from '../services/exchangeRate';

const categories = ["Food", "Transport", "Accommodation", "Activities", "Shopping", "Other"];
const currencies = availableCurrencies;

export default function AddEditTransactionScreen() {
    const { transactionId } = useLocalSearchParams();
    const router = useRouter();
    const [isEditMode, setIsEditMode] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [loadError, setLoadError] = useState(false);

    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [currency, setCurrency] = useState('USD');
    const [category, setCategory] = useState(categories[0]);
    const [convertedAmount, setConvertedAmount] = useState<string | null>(null);
    const [homeCurrency, setHomeCurrency] = useState('IDR');

    useEffect(() => {
        let active = true;
        const load = async () => {
            try {
                const settings = await getUserSettings();
                if (!active) return;
                setHomeCurrency(settings.home_currency);
                setCurrency(settings.home_currency);
                if (transactionId) {
                    const transaction = await getTransaction(Number(transactionId));
                    if (!transaction) throw new Error('Transaction not found');
                    if (!active) return;
                    setIsEditMode(true);
                    setDescription(transaction.description);
                    setAmount(String(transaction.amount));
                    setCurrency(transaction.currency);
                    setCategory(transaction.category);
                }
            } catch {
                if (active) setLoadError(true);
            } finally {
                if (active) setIsLoading(false);
            }
        };
        load();
        return () => { active = false; };
    }, [transactionId]);

    useEffect(() => {
        const value = Number(amount);
        if (!amount || !Number.isFinite(value) || value <= 0 || currency === homeCurrency) {
            setConvertedAmount(null);
            return;
        }
        try {
            setConvertedAmount(formatCurrencyAmount(convertAmount(value, currency, homeCurrency), homeCurrency));
        } catch {
            setConvertedAmount(null);
        }
    }, [amount, currency, homeCurrency]);

    const handleSave = async () => {
        const amountNum = Number(amount);
        if (isSaving || loadError || !description.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
            Alert.alert('Invalid input', 'Enter a description and a positive amount.');
            return;
        }
        setIsSaving(true);
        const input = { description, amount: amountNum, currency, category };
        try {
            if (isEditMode) {
                await updateTransaction({ id: Number(transactionId), ...input });
            } else {
                await addTransaction(input);
            }
            router.back();
        } catch {
            Alert.alert('Database error', 'Could not save the transaction.');
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) return <ActivityIndicator style={{ flex: 1 }} />;
    if (loadError) return <Text style={{ padding: 20 }}>Transaction could not be loaded.</Text>;

    return (
        <View style={styles.container}>
            <Text style={styles.label}>Description</Text>
            <TextInput
                style={styles.input}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Lunch at a cafe"
            />

            <Text style={styles.label}>Amount</Text>
            <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="e.g., 25.50"
            />
            {convertedAmount && (
                <Text style={styles.convertedAmount}>
                    ≈ {convertedAmount} (demo rate)
                </Text>
            )}

            <Text style={styles.label}>Currency</Text>
            <View style={styles.pickerContainer}>
                <Picker selectedValue={currency} onValueChange={setCurrency}>
                    {currencies.map(c => <Picker.Item key={c} label={c} value={c} />)}
                </Picker>
            </View>

            <Text style={styles.label}>Category</Text>
            <View style={styles.pickerContainer}>
                <Picker selectedValue={category} onValueChange={setCategory}>
                    {categories.map(c => <Picker.Item key={c} label={c} value={c} />)}
                </Picker>
            </View>

            <View style={{marginTop: 20}} />
            <Button
                title={isEditMode ? "Update Transaction" : "Save Transaction"}
                disabled={isSaving}
                onPress={handleSave}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: 'white'
    },
    label: {
        fontSize: 16,
        color: '#34495e',
        marginTop: 15,
        marginBottom: 5,
        fontWeight: '500'
    },
    input: {
        borderWidth: 1,
        borderColor: '#bdc3c7',
        padding: 12,
        borderRadius: 8,
        marginBottom: 10,
        fontSize: 16
    },
    pickerContainer: {
        borderWidth: 1,
        borderColor: '#bdc3c7',
        borderRadius: 8,
        marginBottom: 10
    },
    convertedAmount: {
        fontSize: 14,
        color: '#7f8c8d',
        marginTop: -5,
        marginBottom: 10,
        fontStyle: 'italic'
    },
    loader: {
        marginVertical: 5
    }
});
