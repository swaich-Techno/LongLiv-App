package `in`.bsocio.longliv.core.common

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.UUID

enum class UserRole {
    CLIENT,
    PROVIDER,
    ADMIN,
    SUPER_ADMIN,
}

enum class ServiceCategory(val displayName: String, val punjabiName: String) {
    DAY_CARE("Day Care Helper", "ਡੇ ਕੇਅਰ ਸਹਾਇਕ"),
    PHYSIOTHERAPY("Physiotherapy", "ਫਿਜ਼ੀਓਥੈਰੇਪੀ"),
    DRIVER_WITH_TAXI("Driver with taxi", "ਟੈਕਸੀ ਸਮੇਤ ਡਰਾਈਵਰ"),
    DRIVER_ONLY("Driver only", "ਕੇਵਲ ਡਰਾਈਵਰ"),
}

enum class BookingStatus {
    REQUESTED,
    ACCEPTED,
    PAID,
    WORKING,
    REVIEW,
    CONFIRMED,
    RELEASED,
    REJECTED,
    CANCELLED,
}

enum class ProviderStatus {
    OFFLINE,
    AVAILABLE,
    ASSIGNED,
    TRAVELLING,
    ARRIVED,
    WORKING,
    ON_BREAK,
    UNAVAILABLE,
}

enum class PaymentMode {
    SIMULATION,
    SANDBOX,
    LIVE_DISABLED,
}

data class MoneyBreakdown(
    val providerFeePaise: Long,
    val companyChargePaise: Long,
    val customerTotalPaise: Long,
    val partnerAGrossPaise: Long,
    val partnerBGrossPaise: Long,
) {
    init {
        require(providerFeePaise >= 0) { "Provider fee cannot be negative" }
        require(companyChargePaise == partnerAGrossPaise + partnerBGrossPaise) {
            "Partner allocations must exactly equal the company charge"
        }
        require(customerTotalPaise == providerFeePaise + companyChargePaise) {
            "Customer total must equal provider fee plus company charge"
        }
    }
}

object FinanceRules {
    const val COMPANY_PERCENT = 20L

    fun quote(providerFeePaise: Long): MoneyBreakdown {
        require(providerFeePaise >= 0) { "Provider fee cannot be negative" }
        val companyCharge = (providerFeePaise * COMPANY_PERCENT + 50L) / 100L
        val partnerA = companyCharge / 2L
        val partnerB = companyCharge - partnerA
        return MoneyBreakdown(
            providerFeePaise = providerFeePaise,
            companyChargePaise = companyCharge,
            customerTotalPaise = providerFeePaise + companyCharge,
            partnerAGrossPaise = partnerA,
            partnerBGrossPaise = partnerB,
        )
    }

    fun format(paise: Long): String = "₹%,.2f".format(paise / 100.0)
}

data class ProviderCard(
    val id: String,
    val displayName: String,
    val service: ServiceCategory,
    val experienceYears: Int,
    val verified: Boolean,
    val available: Boolean,
    val feePaise: Long,
    val rating: Double,
    val distanceKm: Double,
)

data class Booking(
    val id: String,
    val clientId: String,
    val providerId: String,
    val providerDisplayName: String,
    val service: ServiceCategory,
    val scheduledDate: LocalDate,
    val scheduledTime: LocalTime,
    val quote: MoneyBreakdown,
    val status: BookingStatus,
    val paymentMode: PaymentMode = PaymentMode.SIMULATION,
    val createdAt: Instant = Instant.now(),
) {
    val shortId: String get() = "LL-B-${id.takeLast(5).uppercase()}"
}

data class ShiftState(
    val active: Boolean = false,
    val consentAccepted: Boolean = false,
    val locationPermissionGranted: Boolean = false,
    val providerStatus: ProviderStatus = ProviderStatus.OFFLINE,
    val startedAt: Instant? = null,
    val lastUpdateAt: Instant? = null,
)

data class ApprovalRequest(
    val id: String,
    val bookingId: String,
    val amountPaise: Long,
    val beneficiaryProviderId: String,
    val initiatedByPartnerId: String,
    val approvedByPartnerId: String? = null,
    val released: Boolean = false,
) {
    fun approve(checkerPartnerId: String): ApprovalRequest {
        require(checkerPartnerId != initiatedByPartnerId) { "A partner cannot approve their own request" }
        require(approvedByPartnerId == null) { "This request is already approved" }
        return copy(approvedByPartnerId = checkerPartnerId)
    }
}

data class DemoState(
    val providers: List<ProviderCard> = DemoFixtures.providers,
    val bookings: List<Booking> = emptyList(),
    val activeRole: UserRole = UserRole.CLIENT,
    val shift: ShiftState = ShiftState(),
    val approvals: List<ApprovalRequest> = emptyList(),
    val language: AppLanguage = AppLanguage.ENGLISH,
)

enum class AppLanguage { ENGLISH, PUNJABI }

object DemoFixtures {
    val providers = listOf(
        ProviderCard(
            id = "LL-P-00001",
            displayName = "Aman K.",
            service = ServiceCategory.DAY_CARE,
            experienceYears = 6,
            verified = true,
            available = true,
            feePaise = 100_000,
            rating = 4.9,
            distanceKm = 2.4,
        ),
        ProviderCard(
            id = "LL-P-00002",
            displayName = "Simran G.",
            service = ServiceCategory.PHYSIOTHERAPY,
            experienceYears = 8,
            verified = true,
            available = true,
            feePaise = 150_000,
            rating = 4.8,
            distanceKm = 4.1,
        ),
        ProviderCard(
            id = "LL-P-00003",
            displayName = "Harpreet S.",
            service = ServiceCategory.DRIVER_WITH_TAXI,
            experienceYears = 10,
            verified = true,
            available = false,
            feePaise = 120_000,
            rating = 4.7,
            distanceKm = 6.8,
        ),
    )
}

class DemoCoordinator(initial: DemoState = DemoState()) {
    var state: DemoState = initial
        private set

    fun switchRole(role: UserRole) {
        state = state.copy(activeRole = role)
    }

    fun switchLanguage(language: AppLanguage) {
        state = state.copy(language = language)
    }

    fun requestBooking(provider: ProviderCard): Booking {
        require(state.activeRole == UserRole.CLIENT) { "Only a client can request a booking" }
        require(provider.verified && provider.available) { "Provider is not eligible for matching" }
        val booking = Booking(
            id = UUID.randomUUID().toString(),
            clientId = "LL-C-00001",
            providerId = provider.id,
            providerDisplayName = provider.displayName,
            service = provider.service,
            scheduledDate = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1),
            scheduledTime = LocalTime.of(10, 30),
            quote = FinanceRules.quote(provider.feePaise),
            status = BookingStatus.REQUESTED,
        )
        state = state.copy(bookings = state.bookings + booking)
        return booking
    }

    fun transitionBooking(bookingId: String, next: BookingStatus) {
        val allowed = mapOf(
            BookingStatus.REQUESTED to setOf(BookingStatus.ACCEPTED, BookingStatus.REJECTED, BookingStatus.CANCELLED),
            BookingStatus.ACCEPTED to setOf(BookingStatus.PAID, BookingStatus.CANCELLED),
            BookingStatus.PAID to setOf(BookingStatus.WORKING, BookingStatus.CANCELLED),
            BookingStatus.WORKING to setOf(BookingStatus.REVIEW),
            BookingStatus.REVIEW to setOf(BookingStatus.CONFIRMED),
            BookingStatus.CONFIRMED to setOf(BookingStatus.RELEASED),
        )
        state = state.copy(
            bookings = state.bookings.map { booking ->
                if (booking.id != bookingId) booking
                else {
                    require(next in allowed[booking.status].orEmpty()) {
                        "Invalid booking transition ${booking.status} -> $next"
                    }
                    booking.copy(status = next)
                }
            },
        )
    }

    fun setTrackingConsent(accepted: Boolean) {
        val shift = if (accepted) state.shift.copy(consentAccepted = true)
        else ShiftState(consentAccepted = false)
        state = state.copy(shift = shift)
    }

    fun setLocationPermission(granted: Boolean) {
        val shift = if (granted) state.shift.copy(locationPermissionGranted = true)
        else state.shift.copy(
            active = false,
            locationPermissionGranted = false,
            providerStatus = ProviderStatus.OFFLINE,
            lastUpdateAt = null,
        )
        state = state.copy(shift = shift)
    }

    fun startShift() {
        require(state.shift.consentAccepted) { "Tracking policy consent is required" }
        require(state.shift.locationPermissionGranted) { "Location permission is required" }
        state = state.copy(
            shift = state.shift.copy(
                active = true,
                providerStatus = ProviderStatus.AVAILABLE,
                startedAt = Instant.now(),
                lastUpdateAt = Instant.now(),
            ),
        )
    }

    fun endShift() {
        state = state.copy(
            shift = ShiftState(
                active = false,
                consentAccepted = state.shift.consentAccepted,
                locationPermissionGranted = state.shift.locationPermissionGranted,
                providerStatus = ProviderStatus.OFFLINE,
            ),
        )
    }

    fun initiatePayout(bookingId: String, partnerId: String): ApprovalRequest {
        val booking = state.bookings.single { it.id == bookingId }
        require(booking.status == BookingStatus.CONFIRMED) { "Only confirmed work is payout eligible" }
        require(state.approvals.none { it.bookingId == bookingId }) { "A payout already exists for this booking" }
        val request = ApprovalRequest(
            id = UUID.randomUUID().toString(),
            bookingId = bookingId,
            amountPaise = booking.quote.providerFeePaise,
            beneficiaryProviderId = booking.providerId,
            initiatedByPartnerId = partnerId,
        )
        state = state.copy(approvals = state.approvals + request)
        return request
    }

    fun approvePayout(requestId: String, checkerPartnerId: String) {
        state = state.copy(
            approvals = state.approvals.map { request ->
                if (request.id == requestId) request.approve(checkerPartnerId) else request
            },
        )
    }
}

fun Booking.formattedSchedule(): String {
    val formatter = DateTimeFormatter.ofPattern("EEE, d MMM • h:mm a")
    return scheduledDate.atTime(scheduledTime).format(formatter)
}
