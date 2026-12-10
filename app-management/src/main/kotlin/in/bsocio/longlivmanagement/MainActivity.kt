package `in`.bsocio.longlivmanagement

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Approval
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.Button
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import `in`.bsocio.longliv.core.common.FinanceRules
import `in`.bsocio.longliv.core.common.UserRole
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

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { LongLivTheme { ManagementApp() } }
    }
}

private data class ManagementDestination(
    val route: String,
    val label: String,
    val icon: ImageVector,
)

private val managementDestinations = listOf(
    ManagementDestination("dashboard", "Overview", Icons.Outlined.Dashboard),
    ManagementDestination("operations", "Live ops", Icons.Outlined.LocationOn),
    ManagementDestination("providers", "Providers", Icons.Outlined.Groups),
    ManagementDestination("finance", "Finance", Icons.Outlined.Payments),
    ManagementDestination("atlas", "ATLAS", Icons.Outlined.AutoAwesome),
)

@Composable
private fun ManagementApp(viewModel: ManagementViewModel = viewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            NavigationBar {
                managementDestinations.forEach { destination ->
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
                        label = { Text(destination.label) },
                    )
                }
            }
        },
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = "dashboard",
            modifier = Modifier.padding(innerPadding),
        ) {
            composable("dashboard") {
                DashboardScreen(
                    state = state,
                    onRoleChange = viewModel::switchRole,
                    onOpenAtlas = { navController.navigate("atlas") },
                )
            }
            composable("operations") { OperationsScreen(state) }
            composable("providers") { ProvidersScreen(state) }
            composable("finance") {
                FinanceScreen(
                    state = state,
                    onSelfApprove = viewModel::attemptSelfApproval,
                    onOtherApprove = viewModel::approveAsOtherPartner,
                    onRelease = viewModel::releaseSimulation,
                )
            }
            composable("atlas") { AtlasScreen(state) }
        }
    }
}

@Composable
private fun ManagementList(content: androidx.compose.foundation.lazy.LazyListScope.() -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        content = content,
    )
}

@Composable
private fun DashboardScreen(
    state: ManagementState,
    onRoleChange: (UserRole) -> Unit,
    onOpenAtlas: () -> Unit,
) {
    ManagementList {
        item {
            AppHeader(
                eyebrow = "Private management workspace",
                title = "Operations with accountability",
                subtitle = "Synthetic staging snapshot • no real customers, money, or location history.",
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                FilterChip(
                    selected = state.activeRole == UserRole.ADMIN,
                    onClick = { onRoleChange(UserRole.ADMIN) },
                    label = { Text("Admin") },
                )
                FilterChip(
                    selected = state.activeRole == UserRole.SUPER_ADMIN,
                    onClick = { onRoleChange(UserRole.SUPER_ADMIN) },
                    label = { Text("Super Admin") },
                    leadingIcon = { Icon(Icons.Outlined.AdminPanelSettings, contentDescription = null) },
                )
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                MetricCard("Active bookings", state.snapshot.activeBookings.toString(), Teal, Modifier.weight(1f))
                MetricCard("Available", state.snapshot.availableProviders.toString(), Emerald, Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                MetricCard("Verify", state.snapshot.pendingVerifications.toString(), Gold, Modifier.weight(1f))
                MetricCard("Complaints", state.snapshot.openComplaints.toString(), Color(0xFF6C5B7B), Modifier.weight(1f))
            }
        }
        item {
            AssistantPrompt(
                assistantName = "ATLAS • Read-only",
                message = "One payout approval is pending the other partner. No reconciliation mismatch is present in the synthetic fixture.",
                onOpen = onOpenAtlas,
            )
        }
        item {
            SecureNotice("Super Admin adds technical capability, not extra ownership or a bypass around financial approval.")
        }
    }
}

@Composable
private fun MetricCard(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
    PremiumCard(modifier) {
        Box(Modifier.size(10.dp).background(color, MaterialTheme.shapes.small))
        Spacer(Modifier.height(12.dp))
        Text(value, style = MaterialTheme.typography.headlineLarge)
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun OperationsScreen(state: ManagementState) {
    ManagementList {
        item {
            AppHeader(
                eyebrow = "Live Operations Centre",
                title = "People, not dots",
                subtitle = "List fallback is always available. Phone numbers and off-shift history are excluded.",
            )
        }
        item {
            PremiumCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SectionTitle("LL-P-00001", "Day Care Helper • Aman K.")
                    StatusPill("Available", Teal, Icons.Outlined.LocationOn)
                }
                Spacer(Modifier.height(16.dp))
                Text("Last update: just now • accuracy about 18 m")
                Text(
                    "Visible because an authorised shift is active. Exact location is restricted to operational need.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        item {
            PremiumCard {
                SectionTitle("Operational health")
                Spacer(Modifier.height(14.dp))
                OperationRow("Verified providers", state.snapshot.verifiedProviders.toString(), Teal)
                OperationRow("Active bookings", state.snapshot.activeBookings.toString(), Teal)
                OperationRow("Stale locations", state.snapshot.staleLocations.toString(), Gold)
            }
        }
        item { SecureNotice("Managers and ATLAS cannot remotely activate a provider’s tracking service.") }
    }
}

@Composable
private fun OperationRow(label: String, value: String, color: Color) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 9.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label)
        Text(value, color = color, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ProvidersScreen(state: ManagementState) {
    ManagementList {
        item {
            AppHeader(
                eyebrow = "Verification centre",
                title = "Approve evidence, not assumptions",
                subtitle = "Checklist status only • no identity numbers, document images, or residential addresses.",
            )
        }
        item {
            PremiumCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SectionTitle("LL-P-00004", "Physiotherapy • Review pending")
                    StatusPill("Pending", Gold)
                }
                Spacer(Modifier.height(16.dp))
                VerificationRow("Aadhaar Card", true)
                VerificationRow("PAN Card", true)
                VerificationRow("Blank cheque status", false)
                VerificationRow("Notary-attested affidavit", false)
                VerificationRow("Experience letter", true)
                Spacer(Modifier.height(14.dp))
                OutlinedButton(onClick = {}) { Text("Open human review") }
            }
        }
        item {
            SecureNotice("Verification is never automatic. Qualification changes trigger re-verification, and self-verification is denied at the backend.")
        }
    }
}

@Composable
private fun VerificationRow(label: String, complete: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, modifier = Modifier.weight(1f))
        Icon(
            if (complete) Icons.Outlined.CheckCircle else Icons.Outlined.ErrorOutline,
            contentDescription = if (complete) "Complete" else "Pending",
            tint = if (complete) Teal else Gold,
        )
    }
}

@Composable
private fun FinanceScreen(
    state: ManagementState,
    onSelfApprove: () -> Unit,
    onOtherApprove: () -> Unit,
    onRelease: () -> Unit,
) {
    ManagementList {
        item {
            AppHeader(
                eyebrow = "Shared finance",
                title = "Every rupee has a path",
                subtitle = "Simulation mode • append-only records • both partners see the same shared ledger.",
            )
        }
        item {
            PremiumCard {
                SectionTitle("Booking LL-B-DEMO1", "Demonstration amounts in integer paise")
                Spacer(Modifier.height(16.dp))
                FinanceRow("Provider liability", state.sharedQuote.providerFeePaise)
                FinanceRow("Company charge (20%)", state.sharedQuote.companyChargePaise)
                FinanceRow("Customer total", state.sharedQuote.customerTotalPaise, bold = true)
                HorizontalDivider(Modifier.padding(vertical = 12.dp))
                FinanceRow("Partner A gross allocation", state.sharedQuote.partnerAGrossPaise)
                FinanceRow("Partner B gross allocation", state.sharedQuote.partnerBGrossPaise)
                Text(
                    "Gross allocation is not an automatic withdrawal or final net profit.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        item {
            PremiumCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SectionTitle("Provider payout", "APR-DEMO-0001")
                    StatusPill(
                        when {
                            state.payout.released -> "Released (simulation)"
                            state.payout.approvedByPartnerId != null -> "Approved"
                            else -> "Awaiting checker"
                        },
                        if (state.payout.approvedByPartnerId != null) Teal else Gold,
                        Icons.Outlined.Approval,
                    )
                }
                Spacer(Modifier.height(14.dp))
                FinanceRow("Frozen amount", state.payout.amountPaise, bold = true)
                Text("Beneficiary ${state.payout.beneficiaryProviderId} • initiated by Partner A")
                Spacer(Modifier.height(12.dp))
                Text(state.message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(onClick = onSelfApprove, enabled = state.payout.approvedByPartnerId == null) {
                        Text("Try self-approval")
                    }
                    Button(onClick = onOtherApprove, enabled = state.payout.approvedByPartnerId == null) {
                        Text("Second partner approve")
                    }
                }
                if (state.payout.approvedByPartnerId != null && !state.payout.released) {
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = onRelease) { Text("Release simulation") }
                }
            }
        }
        item {
            PremiumCard {
                SectionTitle("Benipal Laboratory", "Beneficiary-restricted ledger")
                Spacer(Modifier.height(12.dp))
                FinanceRow("Separate 20% lab commission", state.labCommissionPaise, bold = true)
                Text("Entire demonstration commission is assigned to Harkirat Singh and excluded from the shared standard pool.")
            }
        }
        item { SecureNotice("App approval cannot replace independent bank or payment-provider maker-checker controls.") }
    }
}

@Composable
private fun FinanceRow(label: String, paise: Long, bold: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 7.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, modifier = Modifier.weight(1f))
        Text(FinanceRules.format(paise), fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal)
    }
}

@Composable
private fun AtlasScreen(state: ManagementState) {
    ManagementList {
        item {
            AppHeader(
                eyebrow = "Administrative Task, Logistics and Analytics System",
                title = "ATLAS",
                subtitle = "Twenty read-only skills that separate facts, missing data, and recommendations.",
            )
        }
        item {
            PremiumCard {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = Gold)
                    Text("Executive briefing", style = MaterialTheme.typography.titleMedium)
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    "FACTS\n• ${state.snapshot.activeBookings} synthetic active booking\n• ${state.snapshot.availableProviders} verified provider available\n• ${if (state.payout.approvedByPartnerId == null) "1 payout awaiting the other partner" else "payout approved by distinct partner"}\n\nMISSING DATA\n• No external bank settlement confirmation\n\nRECOMMENDATION\n• Keep release in simulation until reconciliation evidence exists.",
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
        }
        item {
            PremiumCard {
                SectionTitle("Read-only boundary")
                Spacer(Modifier.height(12.dp))
                AtlasBoundary("Move money", false)
                AtlasBoundary("Approve own request", false)
                AtlasBoundary("Change roles or tracking", false)
                AtlasBoundary("Summarise authorised records", true)
            }
        }
        item { SecureNotice("ATLAS has no tool for money movement, verification approval, bank changes, role changes, or tracking activation.") }
    }
}

@Composable
private fun AtlasBoundary(label: String, allowed: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label)
        StatusPill(if (allowed) "Allowed" else "Blocked", if (allowed) Teal else MaterialTheme.colorScheme.error)
    }
}
