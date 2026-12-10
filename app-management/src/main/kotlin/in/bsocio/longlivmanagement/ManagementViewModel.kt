package `in`.bsocio.longlivmanagement

import androidx.lifecycle.ViewModel
import `in`.bsocio.longliv.core.common.ApprovalRequest
import `in`.bsocio.longliv.core.common.FinanceRules
import `in`.bsocio.longliv.core.common.MoneyBreakdown
import `in`.bsocio.longliv.core.common.UserRole
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class OperationsSnapshot(
    val verifiedProviders: Int = 1,
    val availableProviders: Int = 1,
    val activeBookings: Int = 1,
    val staleLocations: Int = 0,
    val pendingVerifications: Int = 1,
    val openComplaints: Int = 0,
)

data class ManagementState(
    val activeRole: UserRole = UserRole.ADMIN,
    val snapshot: OperationsSnapshot = OperationsSnapshot(),
    val payout: ApprovalRequest = ApprovalRequest(
        id = "APR-DEMO-0001",
        bookingId = "LL-B-DEMO1",
        amountPaise = 100_000,
        beneficiaryProviderId = "LL-P-00001",
        initiatedByPartnerId = PARTNER_A_ID,
    ),
    val message: String = "A simulated provider payout is waiting for the other partner.",
    val labCommissionPaise: Long = 20_000,
    val sharedQuote: MoneyBreakdown = FinanceRules.quote(100_000),
)

class ManagementViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(ManagementState())
    val state: StateFlow<ManagementState> = mutableState.asStateFlow()

    fun switchRole(role: UserRole) {
        require(role == UserRole.ADMIN || role == UserRole.SUPER_ADMIN)
        mutableState.value = mutableState.value.copy(activeRole = role)
    }

    fun attemptSelfApproval() {
        val current = mutableState.value
        val result = runCatching { current.payout.approve(PARTNER_A_ID) }
        mutableState.value = current.copy(
            message = result.exceptionOrNull()?.message ?: "Unexpected approval result",
        )
    }

    fun approveAsOtherPartner() {
        val current = mutableState.value
        val result = runCatching { current.payout.approve(PARTNER_B_ID) }
        mutableState.value = if (result.isSuccess) {
            current.copy(
                payout = result.getOrThrow(),
                message = "Approved by the distinct second partner. Amount and beneficiary are now frozen.",
            )
        } else {
            current.copy(message = result.exceptionOrNull()?.message ?: "Approval failed")
        }
    }

    fun releaseSimulation() {
        val current = mutableState.value
        if (current.payout.approvedByPartnerId == null) {
            mutableState.value = current.copy(message = "Release blocked: a distinct checker has not approved.")
            return
        }
        mutableState.value = current.copy(
            payout = current.payout.copy(released = true),
            message = "Simulation released. No bank or payment provider was contacted.",
        )
    }

    companion object {
        const val PARTNER_A_ID = "partner-harkirat"
        const val PARTNER_B_ID = "partner-gurpreet"
    }
}

private const val PARTNER_A_ID = ManagementViewModel.PARTNER_A_ID
