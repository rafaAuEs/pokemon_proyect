import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { THEME, cardShadow } from '../theme/modern';

// Campo con etiqueta visible, borde amarillo al tener el foco y error debajo (spec RF6.11).
function Field({ label, error, secure, ...inputProps }) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          secureTextEntry={secure && !visible}
          placeholderTextColor={THEME.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            secure && styles.inputWithToggle,
            focused && styles.inputFocused,
            error && styles.inputError,
          ]}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setVisible((previous) => !previous)}
            style={({ focused: toggleFocused }) => [styles.toggle, toggleFocused && styles.focusRing]}
          >
            <Text style={styles.toggleText}>{visible ? 'Ocultar' : 'Ver'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Tab({ label, active, onPress }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ focused }) => [styles.tab, active && styles.tabActive, focused && styles.focusRing]}
    >
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

export default function LoginScreen({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const isRegister = mode === 'register';

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const submit = async () => {
    setError('');
    setNotice('');
    if (isRegister) {
      if (!username || !regEmail || !regPassword || !confirm) return setError('Rellena todos los campos.');
      if (regPassword !== confirm) return setError('Las contraseñas no coinciden.');
    } else if (!email || !password) {
      return setError('Escribe tu email y tu contraseña.');
    }
    setLoading(true);
    const result = isRegister
      ? await onRegister({ username, email: regEmail, password: regPassword })
      : await onLogin({ email, password });
    setLoading(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    if (isRegister) {
      setUsername('');
      setRegPassword('');
      setConfirm('');
      setEmail(regEmail);
      setMode('login');
      setNotice('¡Cuenta creada! Ya puedes entrar.');
    }
  };

  return (
    <LinearGradient colors={[THEME.red, '#5E1406', THEME.appBgDeep]} style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Image
              source={require('../assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="PokéBattle"
            />
            <Text style={styles.subtitle}>
              {isRegister ? 'Crea tu cuenta de entrenador' : '¡Bienvenido de nuevo, entrenador!'}
            </Text>

            <View style={styles.tabs} accessibilityRole="tablist">
              <Tab label="Entrar" active={!isRegister} onPress={() => switchMode('login')} />
              <Tab label="Crear cuenta" active={isRegister} onPress={() => switchMode('register')} />
            </View>

            {isRegister ? (
              <>
                <Field label="Nombre de entrenador" value={username} onChangeText={setUsername} autoCapitalize="none" />
                <Field label="Email" value={regEmail} onChangeText={setRegEmail} autoCapitalize="none" keyboardType="email-address" />
                <Field label="Contraseña" value={regPassword} onChangeText={setRegPassword} secure />
                <Field label="Confirmar contraseña" value={confirm} onChangeText={setConfirm} secure onSubmitEditing={submit} />
              </>
            ) : (
              <>
                <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                <Field label="Contraseña" value={password} onChangeText={setPassword} secure error={Boolean(error)} onSubmitEditing={submit} />
              </>
            )}

            {error ? (
              <View style={styles.errorRow} accessibilityLiveRegion="polite">
                <Text style={styles.errorText}>⚠ {error}</Text>
              </View>
            ) : null}
            {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

            {loading ? (
              <ActivityIndicator size="large" color={THEME.yellow} style={styles.loader} />
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={submit}
                style={({ pressed, focused }) => [styles.button, pressed && styles.buttonPressed, focused && styles.focusRing]}
              >
                <Text style={styles.buttonText}>{isRegister ? 'CREAR CUENTA' : 'ENTRAR'}</Text>
              </Pressable>
            )}
            <Text style={styles.footnote}>Tu equipo y tu progreso se guardan en tu cuenta.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  keyboardAvoiding: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: 22,
    gap: 14,
    backgroundColor: THEME.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    ...cardShadow,
  },
  logo: { width: '100%', height: 150 },
  subtitle: { color: THEME.textSoft, fontSize: 15, textAlign: 'center' },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 14,
    backgroundColor: THEME.appBgDeep,
  },
  tab: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: THEME.cardRaised },
  tabText: { color: THEME.textSoft, fontSize: 15, fontWeight: '700' },
  tabTextActive: { color: THEME.text, fontWeight: '800' },
  field: { gap: 6 },
  label: { color: THEME.textSoft, fontSize: 13, fontWeight: '800' },
  input: {
    height: 52,
    backgroundColor: THEME.cardRaised,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    fontSize: 16,
    color: THEME.text,
  },
  inputWithToggle: { paddingRight: 84 },
  inputFocused: { borderColor: THEME.yellow },
  inputError: { borderColor: THEME.errorBorder },
  toggle: {
    position: 'absolute',
    right: 4,
    top: 4,
    minWidth: 64,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: { color: THEME.yellow, fontSize: 14, fontWeight: '800' },
  errorRow: { flexDirection: 'row', alignItems: 'center' },
  errorText: { color: THEME.errorText, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  noticeText: { color: THEME.hpGreen, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  loader: { marginVertical: 6 },
  button: {
    minHeight: 56,
    backgroundColor: THEME.actionRed,
    borderRadius: 16,
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  buttonText: { color: THEME.text, fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  footnote: { color: THEME.textSoft, fontSize: 13, textAlign: 'center' },
  focusRing: THEME.focusRing,
});
