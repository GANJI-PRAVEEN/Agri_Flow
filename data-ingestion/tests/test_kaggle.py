import pandas as pd

from kaggle_history import normalize


def test_archive_filters_conflicts_and_flags_but_preserves_grades():
    row = dict(state="S", district="D", market="M", commodity="Tomato",
               variety="Local", grade="FAQ", arrival_date=pd.Timestamp("2024-01-01"),
               min_price=1000, max_price=3000, modal_price=2000, flag=None)
    result = normalize(pd.DataFrame([
        row, row, {**row, "grade": "B"}, {**row, "flag": "suspect", "market": "X"},
        {**row, "market": "Y"}, {**row, "market": "Y", "modal_price": 2400}
    ]))
    assert result.market.tolist() == ["M", "M"]
    assert result.variety.nunique() == 2
    assert result.modal_price.tolist() == [20, 20]
