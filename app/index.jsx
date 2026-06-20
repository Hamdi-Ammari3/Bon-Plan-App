import { useState, useEffect, useRef } from "react"
import {StyleSheet,Text,View,TouchableOpacity,ScrollView,ActivityIndicator,Image,Dimensions,Animated,Platform,Linking,StatusBar,Alert} from "react-native"
import { collection, getDocs, Timestamp, getDoc, doc,query,where } from "firebase/firestore"
import { DB } from "../firebaseConfig"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { SafeAreaView,useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { MaterialIcons,FontAwesome5,Entypo,Ionicons } from "@expo/vector-icons"

const { width, height } = Dimensions.get("window")

const Index = () => {
    const router = useRouter();

    return (
        <SafeAreaView style={styles.container}>
            <Text>T SHOP</Text>
        </SafeAreaView>
    );
};

export default Index;

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: "#fff" 
    },
});