package `in`.bsocio.longliv.contracts

import `in`.bsocio.longliv.core.common.ApprovalRequest
import `in`.bsocio.longliv.core.common.BookingStatus
import `in`.bsocio.longliv.core.common.DemoCoordinator
import `in`.bsocio.longliv.core.common.DemoFixtures
import `in`.bsocio.longliv.core.common.FinanceRules
import `in`.bsocio.longliv.core.common.ProviderCard
import `in`.bsocio.longliv.core.common.ProviderStatus
import `in`.bsocio.longliv.core.common.UserRole
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

class FinanceArithmeticContractTest {
    @Test
    fun `company charge is twenty percent and customer total reconciles`() {
        val quote = FinanceRules.quote(providerFeePaise = 100_000)

        assertEquals(100_000L, quote.providerFeePaise)
        assertEquals(20_000L, quote.companyChargePaise)
        assertEquals(120_000L, quote.customerTotalPaise)
        assertEquals(quote.companyChargePaise, quote.partnerAGrossPaise + quote.partnerBGrossPaise)
    }

    @Test
    fun `rounding keeps every paise assigned exactly once`() {
        val quote = FinanceRules.quote(providerFeePaise = 103)

        assertEquals(21L, quote.companyChargePaise)
        assertEquals(124L, quote.customerTotalPaise)
        assertEquals(21L, quote.partnerAGrossPaise + quote.partnerBGrossPaise)
        assertNotEquals(0L, quote.partnerBGrossPaise)
    }

    @Test
    fun `negative provider fee is rejected`() {
        assertFailsWith<IllegalArgumentException> { FinanceRules.quote(-1) }
    }
}

class BookingStateMachineContractTest {
    @Test
    fun `booking follows the permitted lifecycle`() {
        val coordinator = DemoCoordinator()
        val booking = coordinator.requestBooking(DemoFixtures.providers.first())
        val lifecycle = listOf(
            BookingStatus.ACCEPTED,
            BookingStatus.PAID,
            BookingStatus.WORKING,
            BookingStatus.REVIEW,
            BookingStatus.CONFIRMED,
            BookingStatus.RELEASED,
        )

        lifecycle.forEach { next -> coordinator.transitionBooking(booking.id, next) }

        assertEquals(BookingStatus.RELEASED, coordinator.state.bookings.single().status)
    }

    @Test
    fun `booking cannot skip from requested directly to paid`() {
        val coordinator = DemoCoordinator()
        val booking = coordinator.requestBooking(DemoFixtures.providers.first())

        assertFailsWith<IllegalArgumentException> {
            coordinator.transitionBooking(booking.id, BookingStatus.PAID)
        }
        assertEquals(BookingStatus.REQUESTED, coordinator.state.bookings.single().status)
    }

    @Test
    fun `only a client can request a booking and provider must be eligible`() {
        val providerCoordinator = DemoCoordinator().apply { switchRole(UserRole.PROVIDER) }
        assertFailsWith<IllegalArgumentException> {
            providerCoordinator.requestBooking(DemoFixtures.providers.first())
        }

        val unavailableProvider = DemoFixtures.providers.first().copy(available = false)
        assertFailsWith<IllegalArgumentException> {
            DemoCoordinator().requestBooking(unavailableProvider)
        }
    }
}

class DualApprovalContractTest {
    @Test
    fun `maker cannot approve own payout and checker can`() {
        val pending = ApprovalRequest(
            id = "approval-1",
            bookingId = "booking-1",
            amountPaise = 100_000,
            beneficiaryProviderId = "provider-1",
            initiatedByPartnerId = "partner-a",
        )

        assertFailsWith<IllegalArgumentException> { pending.approve("partner-a") }

        val approved = pending.approve("partner-b")
        assertEquals("partner-b", approved.approvedByPartnerId)
        assertFalse(approved.released, "Approval must not pretend a real payout was released")
        assertFailsWith<IllegalArgumentException> { approved.approve("partner-c") }
    }

    @Test
    fun `payout cannot be initiated before work is confirmed`() {
        val coordinator = DemoCoordinator()
        val booking = coordinator.requestBooking(DemoFixtures.providers.first())

        assertFailsWith<IllegalArgumentException> {
            coordinator.initiatePayout(booking.id, "partner-a")
        }
    }
}

class ContactPrivacyContractTest {
    @Test
    fun `provider cards expose no direct contact or address field`() {
        val forbiddenTokens = listOf("phone", "mobile", "email", "contact", "address")
        val exposedFields = ProviderCard::class.java.declaredFields.map { it.name.lowercase() }

        forbiddenTokens.forEach { forbidden ->
            assertTrue(exposedFields.none { forbidden in it }, "ProviderCard exposes forbidden field: $forbidden")
        }
    }

    @Test
    fun `fixtures use masked display names`() {
        DemoFixtures.providers.forEach { provider ->
            assertTrue(provider.displayName.matches(Regex("^[A-Za-z]+ [A-Z]\\.$")))
        }
    }
}

class TrackingAuthorizationContractTest {
    @Test
    fun `shift requires both policy consent and location permission`() {
        val noConsent = DemoCoordinator()
        assertFailsWith<IllegalArgumentException> { noConsent.startShift() }

        val consentOnly = DemoCoordinator().apply { setTrackingConsent(true) }
        assertFailsWith<IllegalArgumentException> { consentOnly.startShift() }

        val permissionOnly = DemoCoordinator().apply { setLocationPermission(true) }
        assertFailsWith<IllegalArgumentException> { permissionOnly.startShift() }
    }

    @Test
    fun `revoking permission immediately stops tracking`() {
        val coordinator = DemoCoordinator().apply {
            setTrackingConsent(true)
            setLocationPermission(true)
            startShift()
        }
        assertTrue(coordinator.state.shift.active)

        coordinator.setLocationPermission(false)

        assertFalse(coordinator.state.shift.active)
        assertFalse(coordinator.state.shift.locationPermissionGranted)
        assertEquals(ProviderStatus.OFFLINE, coordinator.state.shift.providerStatus)
    }

    @Test
    fun `withdrawing tracking consent clears active shift state`() {
        val coordinator = DemoCoordinator().apply {
            setTrackingConsent(true)
            setLocationPermission(true)
            startShift()
        }

        coordinator.setTrackingConsent(false)

        assertFalse(coordinator.state.shift.active)
        assertFalse(coordinator.state.shift.consentAccepted)
        assertEquals(ProviderStatus.OFFLINE, coordinator.state.shift.providerStatus)
    }
}
