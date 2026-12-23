import React, { useState, useRef } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getBudgetTip, ChatMessage } from '../../services/budgetCoach';
import { getFinancialSummary } from '../../database';

export default function AssistantScreen() {
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const handleSend = async () => {
    const message = prompt.trim();
    if (!message || isLoading) return;
    setIsLoading(true);
    setChatHistory(previous => [...previous, { role: 'user', parts: [{ text: message }] }]);
    setPrompt('');
    try {
      const summary = await getFinancialSummary();
      const response = getBudgetTip(message, summary);
      setChatHistory(previous => [...previous, { role: 'model', parts: [{ text: response }] }]);
    } catch {
      Alert.alert('Error', 'Could not load your local budget summary.');
    } finally { setIsLoading(false); }
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={chatHistory}
        style={styles.chatList}
        keyExtractor={(_, index) => index.toString()}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View style={[styles.messageBubble, item.role === 'user' ? styles.userBubble : styles.modelBubble]}>
            <Text style={styles.messageText}>{item.parts[0].text}</Text>
          </View>
        )}
        ListEmptyComponent={<View style={styles.emptyChat}><Text>Local budget coach — no AI service or internet connection. Ask for a spending tip.</Text></View>}
      />

      {isLoading && <ActivityIndicator size="small" color="#3498db" style={{marginVertical: 5}} />}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0} // Adjust this offset as needed
      >
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ask about your budget..."
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity onPress={handleSend} style={styles.sendButton} disabled={isLoading}>
            <Ionicons name="send" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f4f6f8' },
    chatList: { paddingHorizontal: 10, paddingTop: 10 },
    messageBubble: { padding: 12, borderRadius: 20, maxWidth: '85%', marginBottom: 10, elevation: 1 },
    userBubble: { backgroundColor: '#3498db', alignSelf: 'flex-end', borderBottomRightRadius: 5 },
    modelBubble: { backgroundColor: '#e5e5ea', alignSelf: 'flex-start', borderBottomLeftRadius: 5 },
    messageText: { fontSize: 16, color: 'black' },
    emptyChat: { flex: 1, paddingTop: 100, alignItems: 'center' },
    inputContainer: { flexDirection: 'row', alignItems: 'center', padding: 10, borderTopWidth: 1, borderTopColor: '#ddd', backgroundColor: '#f4f6f8'},
    input: { flex: 1, backgroundColor: 'white', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 10, marginRight: 10, borderWidth: 1, borderColor: '#ddd' },
    sendButton: { backgroundColor: '#3498db', borderRadius: 25, width: 50, height: 50, justifyContent: 'center', alignItems: 'center' }
});
