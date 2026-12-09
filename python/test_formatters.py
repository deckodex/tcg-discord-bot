import unittest

from formatters import extract_bracket_queries, find_best_card, format_card_stats


class FormatterTests(unittest.TestCase):
    def test_extract_brackets(self) -> None:
        self.assertEqual(
            extract_bracket_queries("Play [[Adam Smasher]] and [[GD06-001]] and [[adam smasher]]"),
            ["Adam Smasher", "GD06-001"],
        )

    def test_find_and_format(self) -> None:
        cards = [
            {"cardNumber": "MS01-001", "name": "Adam Smasher", "type": "Legend", "color": "Red", "cost": 9, "ram": 2, "power": 9, "isEddiable": True},
            {"cardNumber": "GD06-001", "name": "Strike Freedom", "type": "UNIT", "color": "White", "cost": 6, "lv": 7, "ap": 5, "hp": 6},
        ]
        self.assertEqual(find_best_card(cards, "ms01-001")["name"], "Adam Smasher")
        self.assertIn("RAM 2 · Power 9 · Eddiable", format_card_stats(cards[0]))
        self.assertIn("Lv 7 · AP 5 / HP 6", format_card_stats(cards[1]))


if __name__ == "__main__":
    unittest.main()
