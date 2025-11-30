import { useState, useEffect, useRef } from "react"
import {StyleSheet,Text,View,TouchableOpacity,ScrollView,ActivityIndicator,Image,Dimensions,Animated,Platform,Linking} from "react-native"
import { Marker } from "react-native-maps"
import MapViewClustering from "react-native-map-clustering"
import * as Location from "expo-location"
import { collection, getDocs, Timestamp, getDoc, doc,query,where } from "firebase/firestore"
import { DB } from "../firebaseConfig"
import { SafeAreaView } from "react-native-safe-area-context"
import { MaterialIcons,FontAwesome5,Entypo,Ionicons,FontAwesome } from "@expo/vector-icons"

const { width, height } = Dimensions.get("window")

const Index = () => {
    const mapRef = useRef(null)
    const sheetAnim = useRef(new Animated.Value(1000)).current;

    const [loading, setLoading] = useState(true)
    const [userLocation, setUserLocation] = useState(null)
    const [posts, setPosts] = useState([])
    const [categories, setCategories] = useState([])
    const [categoryFilter, setCategoryFilter] = useState("الكل")
    const [selectedPost, setSelectedPost] = useState(null)
    const [isSheetVisible, setIsSheetVisible] = useState(false)
    const [isPostLoading, setIsPostLoading] = useState(false)
    const [loadedImages, setLoadedImages] = useState({})

    const [region, setRegion] = useState({
        latitude: 36.8065, // Tunisia center
        longitude: 10.1815,
        latitudeDelta: 5,
        longitudeDelta: 5,
    });

    // 🔹 Load user location, posts, and categories progressively
    useEffect(() => {
        (async () => {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== "granted") {
                    console.log("Location permission denied, using default.");
                    setLoading(false);
                } else {
                    try {
                        const userPos = await Location.getCurrentPositionAsync({});
                        const coords = userPos.coords;
                        setUserLocation(coords);

                        setTimeout(() => {
                            mapRef.current?.animateToRegion(
                                {
                                    latitude: coords.latitude,
                                    longitude: coords.longitude,
                                    latitudeDelta: 0.1,
                                    longitudeDelta: 0.1,
                                },
                                2500
                            );
                        }, 800);
                    } catch (gpsError) {
                        console.log("GPS disabled, fallback to default:", gpsError);
                    }
                }

                const now = Timestamp.now();
                const postsRef = collection(DB, "posts");

                //Query only active posts
                const activePostsQuery = query(
                    postsRef,
                    where("isActive", "==", true),
                    where("canceled", "==", false)
                );

                const [postsSnap, catSnap] = await Promise.all([
                    getDocs(activePostsQuery),
                    getDoc(doc(DB, "categories", "6mTU8aEAcAxdIdhsXA9L")),
                ]);

                //Filter expired posts (client-side check)
                const activePosts = postsSnap.docs
                    .map((doc) => ({ id: doc.id, ...doc.data() }))
                    .filter((p) => p.end_date?.toMillis() >= now.toMillis());

                setPosts(activePosts);
                
                if (catSnap.exists()) {
                    setCategories(catSnap.data().categories_array || []);
                }
            } catch (e) {
                console.log("Error loading map:", e);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // 🔹 Function to handle recentering
    const handleRecenter = async () => {
        try {
            if (!userLocation) {
                const { status } = await Location.requestForegroundPermissionsAsync()
                if (status === "granted") {
                    const userPos = await Location.getCurrentPositionAsync({})
                    const coords = userPos.coords
                    setUserLocation(coords)

                    mapRef.current?.animateToRegion(
                        {
                            latitude: coords.latitude,
                            longitude: coords.longitude,
                            latitudeDelta: 0.05,
                            longitudeDelta: 0.05,
                        },
                        1500
                    )
                } else {
                    console.log("Permission required", "We need your location to center the map.")
                }
            } else {
                mapRef.current?.animateToRegion(
                    {
                        latitude: userLocation.latitude,
                        longitude: userLocation.longitude,
                        latitudeDelta: 0.05,
                        longitudeDelta: 0.05,
                    },
                    1500
                )
            }
        } catch (error) {
            console.log("Recenter error:", error)
        }
    }

    // 🔁 Handle Refresh Fetching Posts
    const handleRefreshPosts = async () => {
        try {
            setLoading(true);

            const now = Timestamp.now();
            const postsRef = collection(DB, "posts");

            //Query only active, non-canceled posts
            const activePostsQuery = query(
                postsRef,
                where("isActive", "==", true),
                where("canceled", "==", false),
            );

            // Fetch posts and categories simultaneously
            const [postsSnap, catSnap] = await Promise.all([
                getDocs(activePostsQuery),
                getDoc(doc(DB, "categories", "6mTU8aEAcAxdIdhsXA9L")),
            ]);

            //Filter expired posts client-side (as an extra safety check)
            const activePosts = postsSnap.docs
                .map((doc) => ({ id: doc.id, ...doc.data() }))
                .filter((p) => p.end_date?.toMillis() >= now.toMillis());

            // Update state
            setPosts(activePosts);

            // 🗺️ Fit map to new posts
            if (activePosts.length > 0 && mapRef.current) {
                const coords = activePosts
                    .filter((post) => post.location)
                    .map((post) => ({
                        latitude: post.location.latitude,
                        longitude: post.location.longitude,
                    }));

                    if (coords.length > 0) {
                        mapRef.current.fitToCoordinates(coords, {
                            edgePadding: { top: 100, right: 100, bottom: 100, left: 100 },
                            animated: true,
                        });
                    }
            }

            if (catSnap.exists()) {
                setCategories(catSnap.data().categories_array || []);
            }

        } catch (error) {
            console.log("Error refreshing posts:", error);
        } finally {
            setLoading(false);
        }
    }

    //Load images before markers show up to make image load faster
    useEffect(() => {
        posts.forEach(post => {
            if (post.thumbnail) {
                Image.prefetch(post.thumbnail);
            }
        });
    }, [posts]);

    // 🔹 Filtered posts by category
    const filteredPosts =
        categoryFilter === "الكل"
        ? posts
        : posts?.filter((post) => post?.category === categoryFilter);

    // 🔹 Format prices
    const formatAmount = (amount) =>
        amount == null ? "" : amount.toLocaleString("fr-TN", { minimumFractionDigits: 0 });

    // 🔹 Category icons
    const getCategoryIcon = (categoryName, isActive) => {
        const color = isActive ? "#fff" : "#000";
        switch (categoryName) {
            case "مطاعم":
                return <MaterialIcons name="restaurant" size={16} color={color} />
            case "مقاهي":
                return <FontAwesome5 name="coffee" size={16} color={color} />
            case "مواد غذائية":
                return <Entypo name="shopping-basket" size={18} color={color} />
            case "ملابس":
                return <FontAwesome5 name="tshirt" size={16} color={color} />
            case "أجهزة إلكترونية":
                return <MaterialIcons name="devices" size={18} color={color} />
            default:
                return <MaterialIcons name="category" size={22} color={color} />
        }
    }

    //Offers bottom slide
    useEffect(() => {
        if (isSheetVisible) {
            Animated.spring(sheetAnim, {
                toValue: 0,
                useNativeDriver: true,
                damping: 20,
            }).start();
        } else {
            Animated.timing(sheetAnim, {
                toValue: 1000,
                duration: 300,
                useNativeDriver: true,
            }).start();
        }
    }, [isSheetVisible]);

    // Handle marker press
    const handleMarkerPress = async (post) => {
        // Show sheet loading state
        setIsSheetVisible(true);
        setIsPostLoading(true);

        // Move map to center slightly above marker
        mapRef.current?.animateToRegion(
            {
                latitude: post.location.latitude - 0.001,
                longitude: post.location.longitude,
                latitudeDelta: 0.0035,
                longitudeDelta: 0.0035,
            },
            800
        );

        // Simulate async fetch for post details
        setTimeout(() => {
            setIsPostLoading(false);
            setSelectedPost(post);
        }, 800);
    };

    //Handle Call Button
    const handleCallShop = () => {
        if (selectedPost?.phone) {
            const phoneNumber = `tel:${selectedPost.phone}`;
            Linking.openURL(phoneNumber).catch(() =>
                Alert.alert("تعذر فتح تطبيق الهاتف")
            )
        } else {
            Alert.alert("رقم الهاتف غير متوفر لهذا المتجر");
        }
    }

    //Like a Post
    const likePosts = async() => {
        
    }

    //Handle Directions Button
    const handleOpenDirections = async () => {
        try {
            if (!selectedPost?.location?.latitude || !selectedPost?.location?.longitude) {
                Alert.alert("خطأ", "لا يمكن تحديد موقع هذا المتجر.");
                return;
            }

            // Check or request user location
            let currentLocation = userLocation;
            if (!currentLocation) {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== "granted") {
                    Alert.alert("تنبيه", "نحتاج الإذن للوصول إلى موقعك حتى نرسم الطريق.");
                    return;
                }
                const userPos = await Location.getCurrentPositionAsync({});
                currentLocation = userPos.coords;
                setUserLocation(currentLocation);
            }

            const lat = selectedPost.location.latitude;
            const lng = selectedPost.location.longitude;

            const mapsURL = Platform.select({
                ios: `maps://app?daddr=${lat},${lng}`,
                android: `https://www.google.com/maps/dir/?api=1&origin=${currentLocation.latitude},${currentLocation.longitude}&destination=${lat},${lng}`,
            });

            Linking.openURL(mapsURL).catch(() =>
                Alert.alert("تعذر فتح تطبيق الخرائط")
            );
        } catch (err) {
            console.log("Directions error:", err);
            Alert.alert("حدث خطأ أثناء محاولة فتح الخريطة");
        }
    }

    //Marker image load
    const handleImageLoad = (id) => {
        setLoadedImages((prev) => ({ ...prev, [id]: true }));
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.map_container}>
                <MapViewClustering
                    ref={mapRef}
                    provider="google"
                    initialRegion={region}
                    showsUserLocation
                    style={styles.map}
                    clusterColor="#ff9500"
                    spiralEnabled={true}
                    animationEnabled={true}
                    tracksViewChanges={false}
                >
                    {filteredPosts.map((post) => {
                        const imageLoaded = loadedImages[post.id] || false;
                        return (
                            <Marker
                                key={post.id}
                                coordinate={post.location}
                                onPress={() => handleMarkerPress(post)}
                                tracksViewChanges={!imageLoaded}
                            >
                                <Animated.View style={{alignItems: "center",justifyContent: "center"}}>
                                    <View style={styles.marker_image_box}>
                                        <Image
                                            source={{ uri: post.thumbnail || post.images?.[0] }}
                                            style={{width: "100%",height: "100%"}}
                                            onLoad={() => handleImageLoad(post.id)}
                                            resizeMode="cover"
                                        />
                                    </View>

                                    <View style={styles.marker_product_name_box}>
                                        <Text
                                            style={styles.marker_product_name_text}
                                            numberOfLines={1}
                                            ellipsizeMode="tail"
                                        >
                                            {post.prod_name || "--"}
                                        </Text>
                                    </View>
                                </Animated.View>
                            </Marker>
                        );
                    })}
                </MapViewClustering>

                {isSheetVisible && (
                    <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: sheetAnim }] }]}>
                        <View style={styles.sheetHandle} />

                        {isPostLoading ? (
                            <View style={styles.loadingOverlay}>
                                <ActivityIndicator size="large" color="#000" />
                                <Text style={styles.loadingOverlay_text}>جاري تحميل تفاصيل العرض...</Text>
                            </View>
                        ) : (
                            selectedPost && (
                                <ScrollView contentContainerStyle={styles.sheetContent}>

                                    {/* ===== Shop Info ===== */}
                                    <View style={styles.shop_info_box}>
                                        <View style={styles.shop_name_sub_title_box}>
                                            <Text style={styles.shop_name_title}>{selectedPost.shop_name}</Text>
                                        </View>
                                        <View style={styles.shop_name_sub_title_box}>
                                            <Text style={styles.shop_name_sub_title}>{selectedPost.category}</Text>
                                            <Entypo name="dot-single" size={20} color="black" />
                                            <Text style={styles.shop_name_sub_title}>{selectedPost.address}</Text>
                                        </View>
                                    </View>

                                    {/* ===== Buttons ===== */}
                                    <View style={styles.product_details_buttons}>
                                        <TouchableOpacity 
                                            style={styles.product_details_copy_number_button}
                                            onPress={handleCallShop}
                                        >
                                            <Ionicons name="call" size={22} color="black" />
                                        </TouchableOpacity>

                                        <TouchableOpacity 
                                            style={styles.product_details_copy_number_button}
                                            onPress={likePosts}
                                        >
                                            <FontAwesome name="heart-o" size={22} color="black" />
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={styles.product_details_get_direction_button}
                                            onPress={handleOpenDirections}
                                        >
                                            <FontAwesome5 name="location-arrow" size={22} color="white" />
                                        </TouchableOpacity>
                                    </View>

                                    {/* ===== Product Info ===== */}
                                    <View style={styles.prod_info_box}>
                                        <Text style={styles.prod_info_box_name}>{selectedPost.prod_name}</Text>
                            
                                        {selectedPost?.discount_type === 'price' ? (
                                            <View style={styles.popup_menu_price_box}>
                                                <Text style={styles.popup_menu_old_price}>{formatAmount(selectedPost?.old_price)}</Text>
                                                <Text>/</Text>
                                                <Text style={styles.popup_menu_new_price}>{formatAmount(selectedPost?.new_price)}</Text>
                                            </View>  
                                        ) : (
                                            <View style={styles.popup_menu_percentage_box}>
                                                <Text style={styles.popup_menu_new_price}>{selectedPost?.percentage}</Text>
                                                <Text style={styles.popup_menu_new_price}>%</Text>
                                                <Text style={styles.popup_menu_new_price}>تخفيض</Text>
                                            </View>
                                        )}
                                        <Text style={styles.popup_date_text}>عرض صالح الى غاية:  {new Date(selectedPost?.end_date?.seconds * 1000).toLocaleDateString('fr-FR')}</Text>
                                
                                        {selectedPost?.images?.length > 0 && (
                                            <ScrollView
                                                horizontal
                                                showsHorizontalScrollIndicator={false}
                                                contentContainerStyle={styles.product_image_slider}
                                            >
                                                {selectedPost.images.map((img, idx) => (
                                                    <Image key={idx} source={{ uri: img }} style={styles.productImage} />
                                                ))}
                                            </ScrollView>
                                        )}

                                    </View>
                            
                                    <View style={styles.close_button_box}>
                                        <TouchableOpacity
                                            onPress={() => setIsSheetVisible(false)}
                                            style={styles.closeButton}
                                        >
                                            <Ionicons name="close" size={24} color="black" />
                                        </TouchableOpacity>
                                    </View>
                                </ScrollView>
                            )
                        )}
                    </Animated.View>
                )}

                {/* 🟡 Overlay while loading */}
                {loading && (
                    <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color="#000" />
                        <Text style={styles.loadingOverlay_text}>جاري تحميل العروض...</Text>
                    </View>
                )}

                <View style={styles.location_recentre_box}>
                    <TouchableOpacity 
                        style={styles.location_recentre_box_button}
                        onPress={handleRecenter}
                    >
                        <FontAwesome5 name="location-arrow" size={24} color="black" />
                    </TouchableOpacity>
                    <TouchableOpacity 
                        style={styles.location_recentre_box_button}
                        onPress={handleRefreshPosts}
                    >
                        <FontAwesome5 name="sync-alt" size={22} color="black" />
                    </TouchableOpacity>                
                </View>

                {/* 🟢 Category bar */}
                <View style={styles.bottom_category_bar}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.categories_scroll}
                    >
                        {categories.map((c) => c.name).map((cat) => (
                            <TouchableOpacity
                                key={cat}
                                style={[
                                    styles.category_button,
                                    categoryFilter === cat && styles.category_button_active,
                                ]}
                                onPress={() => setCategoryFilter(cat)}
                            >
                                <View style={styles.category_content}>
                                    {getCategoryIcon(cat, categoryFilter === cat)}
                                    <Text
                                        style={[
                                            styles.category_text,
                                            categoryFilter === cat && styles.category_text_active,
                                        ]}
                                    >
                                        {cat}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </View>
        </SafeAreaView>
    );
};

export default Index;

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: "#fff" 
    },
    map_container: {
        flex: 1,
        position: 'relative',
    },
    map: { 
        width: width, 
        height: height 
    },
    loadingOverlay: {
        position: "absolute",
        top: "40%",
        left: 0,
        right: 0,
        alignItems: "center",
        backgroundColor: "rgba(255,255,255,0.8)",
        padding: 16,
        borderRadius: 10,
        marginHorizontal: 40,
    },
    loadingOverlay_text:{
        fontFamily: "Cairo_400Regular",
        fontSize: 14,
        color: "#000",
    },
    marker_image_box:{
        width: 35,
        height: 35,
        borderRadius: 35,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#d37b01ff",
        backgroundColor: "#fff",
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
        elevation: 3,
    },
    marker_product_name_box:{
        width:80,
        height:22,
        marginTop:2,
        alignItems:'center',
        justifyContent:'center',
        backgroundColor:'rgba(255,255,255,0.95)',
        borderRadius:5,
        paddingHorizontal: 5,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
        elevation: 2,
    },
    marker_product_name_text:{
        width: '100%',
        fontFamily:'Cairo_700Bold',
        fontSize:11,
        color:"#d37b01ff",
        lineHeight:20,
        textAlign: 'center',
        flexShrink: 1,
    },
    bottomSheet: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: '50%',
        backgroundColor: '#fff',
        borderTopLeftRadius: 17,
        borderTopRightRadius: 17,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 10,
        zIndex: 2000,
    },
    sheetHandle: {
        width: 50,
        height: 5,
        borderRadius: 3,
        backgroundColor: '#ccc',
        alignSelf: 'center',
        marginTop: 8,
        marginBottom: 10,
    },
    sheetContent: {
        paddingVertical:0,
        paddingHorizontal:20,
        alignItems: 'center',
        gap:10,
    },
    shop_info_box:{
        width:'100%',
        height:60,
        justifyContent:'center',
        alignItems:'center',
        gap:5,
    },
    shop_name_sub_title_box:{
        flexDirection:'row-reverse',
        justifyContent:'center',
        alignItems:'center',
    },
    shop_name_title:{
        fontFamily:'Cairo_700Bold',
        fontSize:14,
        color:"#000",
        lineHeight:25,
    },
    shop_name_sub_title:{
        fontFamily:'Cairo_400Regular',
        fontSize:12,
        color:"#000",
        lineHeight:25,
    },
    product_details_buttons:{
        width:'100%',
        height:40,
        flexDirection:'row',
        justifyContent:'space-around',
        alignItems:'center',
    },
    product_details_copy_number_button:{
        width:80,
        height:35,
        borderRadius:15, 
        flexDirection:'row-reverse',
        justifyContent:'center',
        alignItems:'center',   
        gap:10,
        backgroundColor:'#ddd'    
    },
    product_details_copy_number:{
        fontFamily:'Cairo_400Regular',
        color:'#000',
        lineHeight:30,
    },
    product_details_get_direction_button:{
        width:80,
        height:35,
        borderRadius:15,
        justifyContent:'center',
        alignItems:'center',  
        backgroundColor:'#16b1ffff'
    },
    prod_info_box:{
        width:'100%',
        justifyContent:'center',
        alignItems:'center',
    },
    prod_info_box_name:{
        fontFamily:'Cairo_400Regular',
        color:"#000",
        fontSize:14,
        textAlign:'center',
        marginBottom:10
    },
    popup_menu_price_box:{
        flexDirection:'row-reverse',
        alignItems:'center',
        justifyContent:'center',
        gap:7
    },
    popup_menu_percentage_box:{
        flexDirection:'row-reverse',
        alignItems:'center',
        justifyContent:'center',
        gap:5,
    },
    popup_menu_old_price:{
        fontFamily:'Cairo_400Regular',
        color: '#D32F2F',
        textDecorationLine: 'line-through',
        lineHeight:25,
    },
    popup_menu_new_price:{
        fontFamily:'Cairo_700Bold',
        color: '#2E7D32',
        lineHeight:25,
    },
    popup_date_text:{
        fontFamily:'Cairo_400Regular',
        color:"#000",
        fontSize:12,
    },
    close_button_box:{
        position:'absolute',
        top:0,
        right:10,
    },
    closeButton: {
        width:30,
        height:30,
        backgroundColor: '#ddd',
        borderRadius: 30,
        justifyContent:'center',
        alignItems:'center',
    },
    product_image_slider: { 
        marginTop: 10,
        justifyContent:'center',
        alignItems:'center',
        gap:10,
    },
    productImage: { 
        width: 150, 
        height: 150, 
        objectFit:'contain',
        borderRadius: 10, 
    },
    location_recentre_box:{
        position:'absolute',
        bottom:100,
        left: 0,
        right: 0,
        flexDirection:'row-reverse',
        justifyContent:'center',
        alignItems:'center',
        gap:15,
    },
    location_recentre_box_button:{
        height:40,
        width:40,
        justifyContent:'center',
        alignItems:'center',
        backgroundColor:'#fff',
        borderRadius:50,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
        zIndex: 1000,
    },
    bottom_category_bar: {
        height:70,
        backgroundColor: "#fff",
        position: "absolute",
        bottom: 10,
        left: 7,
        right: 7,
        paddingHorizontal: 10,
        borderRadius: 18,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
        zIndex: 1000,
        justifyContent: "center",
    },
    categories_scroll: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 10,
    },
    category_button: {
        backgroundColor: '#E0E0E0',
        paddingVertical: 6,
        paddingHorizontal: 18,
        borderRadius: 15,
    },
    category_button_active: {
        backgroundColor:'#000',
    },
    category_content: {
        flexDirection: "row-reverse",
        alignItems: "center",
        gap: 5,
    },
    category_text: {
        fontFamily: "Cairo_400Regular",
        fontSize: 14,
        color: "#000",
    },
    category_text_active: {
        fontFamily: "Cairo_700Bold",
        color: "#fff",
    },
});