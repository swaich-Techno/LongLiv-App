package `in`.bsocio.longlivassist

import androidx.lifecycle.ViewModel
import `in`.bsocio.longliv.core.common.AppLanguage
import `in`.bsocio.longliv.core.common.BookingStatus
import `in`.bsocio.longliv.core.common.DemoCoordinator
import `in`.bsocio.longliv.core.common.DemoState
import `in`.bsocio.longliv.core.common.ProviderCard
import `in`.bsocio.longliv.core.common.UserRole
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class PublicViewModel : ViewModel() {
    private val coordinator = DemoCoordinator()
    private val mutableState = MutableStateFlow(coordinator.state)
    val state: StateFlow<DemoState> = mutableState.asStateFlow()

    fun switchRole(role: UserRole) = update { coordinator.switchRole(role) }

    fun switchLanguage(language: AppLanguage) = update { coordinator.switchLanguage(language) }

    fun requestBooking(provider: ProviderCard) = update { coordinator.requestBooking(provider) }

    fun transitionBooking(bookingId: String, next: BookingStatus) = update {
        coordinator.transitionBooking(bookingId, next)
    }

    fun acceptTrackingPolicy(accepted: Boolean) = update {
        coordinator.setTrackingConsent(accepted)
    }

    fun setLocationPermission(granted: Boolean) = update {
        coordinator.setLocationPermission(granted)
    }

    fun startShift() = update { coordinator.startShift() }

    fun endShift() = update { coordinator.endShift() }

    private inline fun update(action: () -> Unit) {
        action()
        mutableState.value = coordinator.state
    }
}
