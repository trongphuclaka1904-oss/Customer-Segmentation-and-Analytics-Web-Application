"""Thống kê từng cụm theo đơn vị chi tiêu gốc. Dùng chung cho huấn luyện và API."""

import numpy as np


def summarize(X: np.ndarray, segment_ids: np.ndarray, k: int) -> list[dict]:
    """Trả về k phần tử theo thứ tự mã cụm.

    Mỗi phần tử có: segment_id, count, share, spend_share, mean_spend, median_spend.
    Hai mục cuối là dict sáu khóa theo FEATURES. Cụm trống có count = 0 và hai mục này là None.
    """
    raise NotImplementedError("Vỹ triển khai")
