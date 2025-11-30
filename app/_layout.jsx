import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useFonts } from 'expo-font';

export default function RootLayout() {

    const colorScheme = useColorScheme()

    const [loaded] = useFonts({
        Cairo_400Regular:require('../assets/fonts/Cairo-Regular.ttf'),
        Cairo_700Bold:require('../assets/fonts/Cairo-Bold.ttf')
    })

    if (!loaded) {
        return null;
    }

    return(
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <Stack>
                <Stack.Screen name="index" options={{headerShown:false}}/>
            </Stack>
            <StatusBar style="auto" />
        </ThemeProvider>
        
    )
}