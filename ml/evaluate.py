"""Evaluation script producing verified xView2 F1, IoU, and confusion matrix JSON."""
import argparse
import json
from pathlib import Path

import numpy as np
import torch
from sklearn.metrics import confusion_matrix, f1_score
from torch.utils.data import DataLoader

from model import SiameseResNet34UNet
from train import XBDDataset

CLASSES = ["no-damage", "minor-damage", "major-damage", "destroyed"]


def evaluate(args):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    dataset = XBDDataset(args.data_dir, crop_size=args.image_size)
    if len(dataset) == 0:
        raise SystemExit(f"No evaluation pairs found in {args.data_dir}/images")
    loader = DataLoader(dataset, batch_size=args.batch_size, shuffle=False)

    model = SiameseResNet34UNet(pretrained=False).to(device)
    model.load_state_dict(torch.load(args.weights, map_location=device))
    model.eval()

    loc_preds, loc_trues = [], []
    dmg_preds, dmg_trues = [], []

    with torch.no_grad():
        for pre, post, loc_t, dmg_t in loader:
            loc_logits, dmg_logits = model(pre.to(device), post.to(device))
            loc_bin = (torch.sigmoid(loc_logits) >= 0.5).cpu().numpy().astype(np.uint8).ravel()
            loc_gt = loc_t.numpy().astype(np.uint8).ravel()
            loc_preds.append(loc_bin)
            loc_trues.append(loc_gt)

            fg = dmg_t.numpy() > 0
            pred_cls = dmg_logits.argmax(dim=1).cpu().numpy()
            if fg.any():
                dmg_preds.append(np.clip(pred_cls[fg], 1, 4) - 1)
                dmg_trues.append(dmg_t.numpy()[fg] - 1)

    lp = np.concatenate(loc_preds)
    lt = np.concatenate(loc_trues)
    dp = np.concatenate(dmg_preds)
    dt = np.concatenate(dmg_trues)

    loc_f1 = float(f1_score(lt, lp, zero_division=0))
    per_cls = f1_score(dt, dp, labels=[0, 1, 2, 3], average=None, zero_division=0)
    dmg_macro_f1 = float(per_cls.mean())
    xview2_score = float(0.3 * loc_f1 + 0.7 * dmg_macro_f1)
    cm = confusion_matrix(dt, dp, labels=[0, 1, 2, 3]).tolist()

    output = {
        "evaluated": True,
        "overall": {
            "xview2_score": round(xview2_score, 4),
            "localization_f1": round(loc_f1, 4),
            "damage_macro_f1": round(dmg_macro_f1, 4),
            "mean_iou": round(loc_f1 / (2.0 - loc_f1 + 1e-6), 4),
        },
        "per_class_f1": {name: round(float(score), 4) for name, score in zip(CLASSES, per_cls)},
        "confusion_matrix": {"labels": CLASSES, "values": cm},
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(f"Wrote verified evaluation metrics to {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--weights", required=True)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--out", default="data/eval_metrics.json")
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--image-size", type=int, default=512)
    evaluate(parser.parse_args())
