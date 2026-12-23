import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function TravelScreen() {
    return (
        <View style={styles.container}>
            <Ionicons name="map-outline" size={48} color="#3498db" />
            <Text style={styles.title}>Travel Companion</Text>
            <Text style={styles.text}>The original prototype included a map provider. This offline demo does not load external maps or collect your location.</Text>
            <Text style={styles.text}>Set a trip budget, track expenses by category, and use the local budget coach to plan your spending.</Text>
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: 'white' },
    title: { fontSize: 20, fontWeight: '600', color: '#34495e', marginVertical: 14 },
    text: { color: '#64748b', fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 12 },
});
