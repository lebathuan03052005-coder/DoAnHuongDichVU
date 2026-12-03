import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

interface FormFieldProps {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  isPassword?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  maxLength?: number;
  hint?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  isPassword,
  autoCapitalize = 'sentences',
  maxLength,
  hint,
}) => {
  const [isHidden, setIsHidden] = useState(true);

  return (
    <View>
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <View style={styles.inputWrapper}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          maxLength={maxLength}
          secureTextEntry={isPassword ? isHidden : false}
        />

        {isPassword && (
          <TouchableOpacity
            style={styles.eyeBtn}
            hitSlop={8}
            activeOpacity={0.7}
            onPress={() => setIsHidden((prev) => !prev)}
          >
            <Ionicons
              name={isHidden ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={Colors.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>

      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  required: {
    color: '#DC2626',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    backgroundColor: '#F6F7F5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E9ECE6',
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 10,
  },
  eyeBtn: {
    paddingLeft: 8,
  },
  hint: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
  },
});
