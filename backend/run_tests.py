"""Direct runner for CaseOps security boundary tests."""
import os
import sys

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from tests.test_security_boundaries import (
    test_anonymous_request_fails_closed_and_has_report_only_csp,
    test_csp_can_move_from_report_only_to_enforce_without_relaxing_anti_framing,
    test_expired_token_fails_closed,
    test_wrong_user_cannot_resolve_evidence_id_or_download_ticket,
    test_owner_can_request_only_expiring_private_download_ticket,
    test_wrong_user_cannot_list_another_case_or_ledger,
    test_no_public_proxy_by_storage_key_route_exists,
)


def run_all() -> None:
    tests = [
        ("test_anonymous_request_fails_closed_and_has_report_only_csp", test_anonymous_request_fails_closed_and_has_report_only_csp),
        ("test_csp_can_move_from_report_only_to_enforce_without_relaxing_anti_framing", test_csp_can_move_from_report_only_to_enforce_without_relaxing_anti_framing),
        ("test_expired_token_fails_closed", test_expired_token_fails_closed),
        ("test_wrong_user_cannot_resolve_evidence_id_or_download_ticket", test_wrong_user_cannot_resolve_evidence_id_or_download_ticket),
        ("test_owner_can_request_only_expiring_private_download_ticket", test_owner_can_request_only_expiring_private_download_ticket),
        ("test_wrong_user_cannot_list_another_case_or_ledger", test_wrong_user_cannot_list_another_case_or_ledger),
        ("test_no_public_proxy_by_storage_key_route_exists", test_no_public_proxy_by_storage_key_route_exists),
    ]
    print(f"Running {len(tests)} backend security boundary tests...")
    for name, func in tests:
        try:
            func()
            print(f"  ✔ {name}")
        except Exception as e:
            print(f"  ✖ {name}: {e}")
            sys.exit(1)
    print("\nAll 7 backend security boundary tests PASSED.")


if __name__ == "__main__":
    run_all()
