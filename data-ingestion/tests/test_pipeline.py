import pandas as pd
import pytest
from collectors.agmarknet import records
from processors.clean import clean


def test_units_deduplication():
    row = dict(commodity=" Tomato ", market="A   B", state="S", district="D",
               arrival_date="01/02/2024", min_price=900, max_price=2300, modal_price=2000)
    result = clean(pd.DataFrame([row, row]), "quintal")
    assert len(result) == 1
    assert result.iloc[0].market == "A B" and result.iloc[0].modal_price == 20
    for key, value in [("market", None), ("modal_price", 3000), ("min_price", -1)]:
        with pytest.raises(ValueError):
            clean(pd.DataFrame([{**row, key: value}]), "kg")


@pytest.mark.parametrize("payload", [None, {}, {"records": "bad"}, {"records": [2]}])
def test_invalid_response(payload):
    with pytest.raises(ValueError):
        records(payload)
