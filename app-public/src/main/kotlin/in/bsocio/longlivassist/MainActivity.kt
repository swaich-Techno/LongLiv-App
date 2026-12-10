package `in`.bsocio.longlivassist

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material.icons.outlined.Star
import androidx.compose.material.icons.outlined.WorkOutline
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import `in`.bsocio.longliv.core.common.AppLanguage
import `in`.bsocio.longliv.core.common.Booking
import `in`.bsocio.longliv.core.common.BookingStatus
import `in`.bsocio.longliv.core.common.DemoState
import `in`.bsocio.longliv.core.common.FinanceRules
import `in`.bsocio.longliv.core.common.ProviderCard
import `in`.bsocio.longliv.core.common.ServiceCategory
import `in`.bsocio.longliv.core.common.UserRole
import `in`.bsocio.longliv.core.common.formattedSchedule
import `in`.bsocio.longliv.core.designsystem.AppHeader
import `in`.bsocio.longliv.core.designsystem.AssistantPrompt
import `in`.bsocio.longliv.core.designsystem.Emerald
import `in`.bsocio.longliv.core.designsystem.Gold
import `in`.bsocio.longliv.core.designsystem.LongLivTheme
import `in`.bsocio.longliv.core.designsystem.PremiumCard
import `in`.bsocio.longliv.core.designsystem.SecureNotice
import `in`.bsocio.longliv.core.designsystem.SectionTitle
import `in`.bsocio.longliv.core.designsystem.StatusPill
import `in`.bsocio.longliv.core.designsystem.Teal
import `in`.bsocio.longlivassist.location.ShiftLocationService

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            LongLivTheme {
                LongLivPublicApp()
            }
        }
    }
}

private data class PublicDestination(
    val route: String,
    val clientLabel: String,
    val providerLabel: String,
    val icon: ImageVector,
)

private val publicDestinations = listOf(
    PublicDestination("home", "Home", "Schedule", Icons.Outlined.Home),
    PublicDestination("services", "Services", "Availability", Icons.Outlined.Search),
    PublicDestination("bookings", "Bookings", "Assignments", Icons.Outlined.CalendarMonth),
    PublicDestination("liva", "LIVA", "LIVA", Icons.Outlined.AutoAwesome),
    PublicDestination("profile", "Profile", "Earnings", Icons.Outlined.AccountCircle),
)

@Composable
private fun LongLivPublicApp(viewModel: PublicViewModel = viewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            NavigationBar {
                publicDestinations.forEach { destination ->
                    NavigationBarItem(
                        selected = currentRoute == destination.route,
                        onClick = {
                            navController.navigate(destination.route) {
                                popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(destination.icon, contentDescription = null) },
                        label = {
                            Text(
                                if (state.activeRole == UserRole.PROVIDER) {
                                    destination.providerLabel
                                } else {
                                    destination.clientLabel
                                },
                            )
                        },
                    )
                }
            }
        },
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = "home",
            modifier = Modifier.padding(innerPadding),
        ) {
            composable("home") {
                PublicHomeScreen(
                    state = state,
                    onRoleChange = viewModel::switchRole,
                    onOpenLiva = { navController.navigate("liva") },
                )
            }
            composable("services") {
                ServicesScreen(state = state, onRequestBooking = viewModel::requestBooking)
            }
            composable("bookings") {
                BookingsScreen(state = state, onTransition = viewModel::transitionBooking)
            }
            composable("liva") { LivaScreen(state = state) }
            composable("profile") {
                if (state.activeRole == UserRole.PROVIDER) {
                    ProviderWorkspace(
                        state = state,
                        onAcceptPolicy = viewModel::acceptTrackingPolicy,
                        onPermissionResult = viewModel::setLocationPermission,
                        onStartShift = viewModel::startShift,
                        onEndShift = viewModel::endShift,
                    )
                } else {
                    ClientProfileScreen(
                        language = state.language,
                        onLanguageChange = viewModel::switchLanguage,
                    )
                }
            }
        }
    }
}

@Composable
private fun ScreenList(content: androidx.compose.foundation.lazy.LazyListScope.() -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        content = content,
    )
}

@Composable
private fun PublicHomeScreen(
    state: DemoState,
    onRoleChange: (UserRole) -> Unit,
    onOpenLiva: () -> Unit,
) {
    val isProvider = state.activeRole == UserRole.PROVIDER
    ScreenList {
        item {
            AppHeader(
                eyebrow = if (isProvider) "Provider workspace" else "LongLiv Assist",
                title = if (isProvider) "Good morning, Aman" else "Support that feels close",
                subtitle = if (isProvider) {
                    "Your workday, bookings, and earnings in one calm place."
                } else {
                    "Verified everyday help, with clear prices and private contact details."
                },
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                FilterChip(
                    selected = !isProvider,
                    onClick = { onRoleChange(UserRole.CLIENT) },
                    label = { Text("I need support") },
                )
                FilterChip(
                    selected = isProvider,
                    onClick = { onRoleChange(UserRole.PROVIDER) },
                    label = { Text("I provide support") },
                )
            }
        }
        item {
            if (isProvider) ProviderTodayCard(state) else ClientWelcomeCard(state)
        }
        item {
            AssistantPrompt(
                assistantName = "LIVA • Private by design",
                message = if (isProvider) {
                    "Ask about your verification checklist, shift privacy, or payout status."
                } else {
                    "Tell me what kind of support you need. I only use verified providers and actual demo availability."
                },
                onOpen = onOpenLiva,
            )
        }
        item {
            SecureNotice(
                "Your phone number stays private. Clients and providers communicate through booking-linked messages.",
            )
        }
    }
}

@Composable
private fun ClientWelcomeCard(state: DemoState) {
    PremiumCard {
        SectionTitle("Four trusted services", "Only verified, available providers can be matched.")
        Spacer(Modifier.height(16.dp))
        ServiceCategory.entries.forEachIndexed { index, service ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(service.displayName, fontWeight = FontWeight.SemiBold)
                    Text(
                        "${state.providers.count { it.service == service && it.verified && it.available }} available nearby",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Icon(Icons.Outlined.CheckCircle, contentDescription = "Verified service", tint = Teal)
            }
            if (index != ServiceCategory.entries.lastIndex) HorizontalDivider()
        }
    }
}

@Composable
private fun ProviderTodayCard(state: DemoState) {
    PremiumCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SectionTitle("Today")
            StatusPill(
                text = if (state.shift.active) "On shift" else "Off shift",
                color = if (state.shift.active) Teal else MaterialTheme.colorScheme.onSurfaceVariant,
                icon = Icons.Outlined.LocationOn,
            )
        }
        Spacer(Modifier.height(16.dp))
        Text(
            if (state.bookings.isEmpty()) "No assignments yet. Your availability is still under your control."
            else "${state.bookings.size} demonstration assignment(s) in your schedule.",
            style = MaterialTheme.typography.bodyLarge,
        )
    }
}

@Composable
private fun ServicesScreen(state: DemoState, onRequestBooking: (ProviderCard) -> Unit) {
    ScreenList {
        item {
            AppHeader(
                eyebrow = if (state.activeRole == UserRole.PROVIDER) "Availability" else "Verified services",
                title = if (state.activeRole == UserRole.PROVIDER) "Choose when you work" else "Find the right person",
                subtitle = if (state.activeRole == UserRole.PROVIDER) {
                    "Your status is separate from location permission."
                } else {
                    "Distances are straight-line demonstration estimates, not travel times."
                },
            )
        }
        if (state.activeRole == UserRole.PROVIDER) {
            item {
                PremiumCard {
                    SectionTitle("Weekly availability", "Mon–Sat • 9:00 AM to 6:00 PM")
                    Spacer(Modifier.height(14.dp))
                    StatusPill("Available for new requests", Teal, Icons.Outlined.Schedule)
                    Spacer(Modifier.height(14.dp))
                    OutlinedButton(onClick = {}) { Text("Edit schedule") }
                }
            }
        } else {
            items(state.providers, key = { it.id }) { provider ->
                ProviderCardView(provider = provider, onRequestBooking = onRequestBooking)
            }
        }
    }
}

@Composable
private fun ProviderCardView(provider: ProviderCard, onRequestBooking: (ProviderCard) -> Unit) {
    PremiumCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top,
        ) {
            Column(Modifier.weight(1f)) {
                Text(provider.displayName, style = MaterialTheme.typography.titleLarge)
                Text(provider.service.displayName, color = Teal, style = MaterialTheme.typography.labelLarge)
            }
            StatusPill(if (provider.available) "Available" else "Busy", if (provider.available) Teal else Gold)
        }
        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Text("★ ${provider.rating}", color = Gold, fontWeight = FontWeight.Bold)
            Text("${provider.experienceYears} years")
            Text("≈ ${provider.distanceKm} km")
        }
        Spacer(Modifier.height(14.dp))
        val quote = remember(provider.feePaise) { FinanceRules.quote(provider.feePaise) }
        Text("Provider fee ${FinanceRules.format(quote.providerFeePaise)}")
        Text(
            "+ ${FinanceRules.format(quote.companyChargePaise)} company charge • Total ${FinanceRules.format(quote.customerTotalPaise)}",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(16.dp))
        Button(onClick = { onRequestBooking(provider) }, enabled = provider.verified && provider.available) {
            Text(if (provider.available) "Request appointment" else "Currently unavailable")
        }
    }
}

@Composable
private fun BookingsScreen(
    state: DemoState,
    onTransition: (String, BookingStatus) -> Unit,
) {
    ScreenList {
        item {
            AppHeader(
                eyebrow = if (state.activeRole == UserRole.PROVIDER) "Assignments" else "Bookings",
                title = "A clear path from request to release",
                subtitle = "Every change is role-checked and written to the backend event history.",
            )
        }
        if (state.bookings.isEmpty()) {
            item {
                PremiumCard {
                    Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = Teal)
                    Spacer(Modifier.height(12.dp))
                    SectionTitle("No bookings yet", "Choose an available provider from Services to begin.")
                }
            }
        } else {
            items(state.bookings, key = { it.id }) { booking ->
                BookingCard(booking, state.activeRole, onTransition)
            }
        }
    }
}

@Composable
private fun BookingCard(
    booking: Booking,
    role: UserRole,
    onTransition: (String, BookingStatus) -> Unit,
) {
    PremiumCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(booking.shortId, style = MaterialTheme.typography.labelLarge, color = Teal)
            StatusPill(booking.status.name.lowercase().replaceFirstChar(Char::uppercase))
        }
        Spacer(Modifier.height(12.dp))
        Text(booking.service.displayName, style = MaterialTheme.typography.titleLarge)
        Text("With ${booking.providerDisplayName} • ${booking.formattedSchedule()}")
        Spacer(Modifier.height(12.dp))
        Text(
            "Total ${FinanceRules.format(booking.quote.customerTotalPaise)} • ${booking.paymentMode.name.lowercase()} mode",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        val nextAction = bookingAction(booking.status, role)
        if (nextAction != null) {
            Spacer(Modifier.height(16.dp))
            Button(onClick = { onTransition(booking.id, nextAction.second) }) { Text(nextAction.first) }
        } else {
            Spacer(Modifier.height(12.dp))
            Text(
                bookingWaitingText(booking.status, role),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

private fun bookingAction(status: BookingStatus, role: UserRole): Pair<String, BookingStatus>? = when {
    status == BookingStatus.REQUESTED && role == UserRole.PROVIDER -> "Accept assignment" to BookingStatus.ACCEPTED
    status == BookingStatus.ACCEPTED && role == UserRole.CLIENT -> "Simulate ₹ payment" to BookingStatus.PAID
    status == BookingStatus.PAID && role == UserRole.PROVIDER -> "Start service" to BookingStatus.WORKING
    status == BookingStatus.WORKING && role == UserRole.PROVIDER -> "Mark visit finished" to BookingStatus.REVIEW
    status == BookingStatus.REVIEW && role == UserRole.CLIENT -> "Confirm completed service" to BookingStatus.CONFIRMED
    else -> null
}

private fun bookingWaitingText(status: BookingStatus, role: UserRole): String = when (status) {
    BookingStatus.REQUESTED -> if (role == UserRole.CLIENT) "Waiting for the provider to accept." else "Review before accepting."
    BookingStatus.ACCEPTED -> if (role == UserRole.PROVIDER) "Waiting for verified or simulated customer payment." else "Ready for payment."
    BookingStatus.PAID -> if (role == UserRole.CLIENT) "Payment is simulated and the provider can begin." else "Ready to start."
    BookingStatus.WORKING -> "Service is in progress."
    BookingStatus.REVIEW -> "Waiting for customer confirmation."
    BookingStatus.CONFIRMED -> "Payout now requires maker-checker approval in LongLiv Management."
    BookingStatus.RELEASED -> "Simulated payout released and reconciled."
    BookingStatus.REJECTED -> "The request was rejected."
    BookingStatus.CANCELLED -> "This booking was cancelled."
}

@Composable
private fun LivaScreen(state: DemoState) {
    ScreenList {
        item {
            AppHeader(
                eyebrow = "LongLiv Intelligent Virtual Assistant",
                title = "LIVA",
                subtitle = "Deterministic, role-limited help backed by actual demonstration state.",
            )
        }
        item {
            PremiumCard {
                Text("Try a safe question", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(10.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    AssistChip(onClick = {}, label = { Text("Who is available for day care?") })
                    AssistChip(onClick = {}, label = { Text("Explain the price") })
                    AssistChip(onClick = {}, label = { Text("How does location privacy work?") })
                }
            }
        }
        item {
            PremiumCard {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = Gold)
                    Text("LIVA", style = MaterialTheme.typography.titleMedium)
                }
                Spacer(Modifier.height(12.dp))
                val available = state.providers.filter { it.verified && it.available }
                Text(
                    if (state.activeRole == UserRole.CLIENT) {
                        "I can see ${available.size} verified available demonstration providers. A ₹1,000 provider fee becomes ₹1,200: ₹1,000 remains payable to the provider and ₹200 is the company charge."
                    } else {
                        "Your shift is ${if (state.shift.active) "active" else "off"}. I can explain your own schedule, verification, earnings, and location controls, but I cannot view management ledgers."
                    },
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
        }
        item {
            SecureNotice("LIVA never reveals phone numbers, other users’ records, management finances, or unrestricted location history.")
        }
    }
}

@Composable
private fun ClientProfileScreen(language: AppLanguage, onLanguageChange: (AppLanguage) -> Unit) {
    ScreenList {
        item { AppHeader("Client profile", "Your details, your control", "LL-C-00001 • Contact shown only as •••• 4821") }
        item {
            PremiumCard {
                SectionTitle("Language")
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    FilterChip(
                        selected = language == AppLanguage.ENGLISH,
                        onClick = { onLanguageChange(AppLanguage.ENGLISH) },
                        label = { Text("English") },
                    )
                    FilterChip(
                        selected = language == AppLanguage.PUNJABI,
                        onClick = { onLanguageChange(AppLanguage.PUNJABI) },
                        label = { Text("ਪੰਜਾਬੀ") },
                    )
                }
            }
        }
        item { SecureNotice("Phone-number access requires an authorised support reason and creates an audit record.") }
        item {
            OutlinedButton(onClick = {}, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Outlined.Security, contentDescription = null)
                Text("  Privacy and support")
            }
        }
    }
}

@Composable
private fun ProviderWorkspace(
    state: DemoState,
    onAcceptPolicy: (Boolean) -> Unit,
    onPermissionResult: (Boolean) -> Unit,
    onStartShift: () -> Unit,
    onEndShift: () -> Unit,
) {
    val context = LocalContext.current
    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions(),
    ) { results ->
        val granted = results[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        onPermissionResult(granted)
    }

    ScreenList {
        item { AppHeader("Provider earnings", "₹0.00 available", "No fabricated income • Payouts follow confirmed work and dual approval.") }
        item {
            PremiumCard {
                SectionTitle("Shift and location", "Sharing happens only while you deliberately keep a shift active.")
                Spacer(Modifier.height(14.dp))
                Row(verticalAlignment = Alignment.Top) {
                    Checkbox(
                        checked = state.shift.consentAccepted,
                        onCheckedChange = onAcceptPolicy,
                    )
                    Text(
                        "I understand the purpose, who may view operational location, the seven-day development retention proposal, and how to stop.",
                        modifier = Modifier.padding(top = 11.dp),
                    )
                }
                Spacer(Modifier.height(10.dp))
                if (!state.shift.locationPermissionGranted) {
                    OutlinedButton(
                        onClick = {
                            val permissions = buildList {
                                add(Manifest.permission.ACCESS_COARSE_LOCATION)
                                add(Manifest.permission.ACCESS_FINE_LOCATION)
                                if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
                            }
                            permissionLauncher.launch(permissions.toTypedArray())
                        },
                        enabled = state.shift.consentAccepted,
                    ) {
                        Icon(Icons.Outlined.LocationOn, contentDescription = null)
                        Text("  Allow while in use")
                    }
                } else if (!state.shift.active) {
                    Button(
                        onClick = {
                            onStartShift()
                            ContextCompat.startForegroundService(
                                context,
                                Intent(context, ShiftLocationService::class.java)
                                    .setAction(ShiftLocationService.ACTION_START),
                            )
                        },
                    ) {
                        Text("Start visible shift")
                    }
                } else {
                    StatusPill("Location sharing active", Teal, Icons.Outlined.LocationOn)
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = {
                            context.startService(
                                Intent(context, ShiftLocationService::class.java)
                                    .setAction(ShiftLocationService.ACTION_STOP),
                            )
                            onEndShift()
                        },
                    ) {
                        Text("End shift and stop sharing")
                    }
                }
            }
        }
        item {
            PremiumCard {
                SectionTitle("Payout history")
                Spacer(Modifier.height(16.dp))
                Icon(Icons.Outlined.Payments, contentDescription = null, tint = Teal)
                Spacer(Modifier.height(8.dp))
                Text("No eligible payouts yet", style = MaterialTheme.typography.titleMedium)
                Text("Completed, customer-confirmed work will appear here.")
            }
        }
        item { SecureNotice("No manager or AI can start tracking remotely. Permission revocation, logout, or shift end must stop updates.") }
    }
}
