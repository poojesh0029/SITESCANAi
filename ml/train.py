"""Training script for SiteScan Siamese ResNet34 U-Net on the xBD (xView2) dataset."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset

from model import SiameseResNet34UNet

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


class XBDDataset(Dataset):
    """Expects <root>/images/*_pre_disaster.png, *_post_disaster.png, and <root>/masks/*."""

    def __init__(self, root: str, crop_size: int = 512):
        self.root = Path(root)
        self.crop_size = crop_size
        self.pre_paths = sorted((self.root / "images").glob("*_pre_disaster.png"))

    def __len__(self) -> int:
        return len(self.pre_paths)

    @staticmethod
    def _norm(img: Image.Image) -> torch.Tensor:
        arr = np.asarray(img, dtype=np.float32) / 255.0
        arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
        return torch.from_numpy(arr.transpose(2, 0, 1))

    def __getitem__(self, idx: int):
        pre_path = self.pre_paths[idx]
        post_path = Path(str(pre_path).replace("_pre_disaster.png", "_post_disaster.png"))
        mask_path = self.root / "masks" / pre_path.name.replace("_pre_disaster.png", "_target.png")

        pre = Image.open(pre_path).convert("RGB").resize((self.crop_size, self.crop_size))
        post = Image.open(post_path).convert("RGB").resize((self.crop_size, self.crop_size))
        target = np.asarray(
            Image.open(mask_path).resize((self.crop_size, self.crop_size), Image.NEAREST),
            dtype=np.int64,
        )
        loc_mask = (target > 0).astype(np.float32)[None, ...]
        return self._norm(pre), self._norm(post), torch.from_numpy(loc_mask), torch.from_numpy(target)


class DiceBCELoss(nn.Module):
    def __init__(self):
        super().__init__()
        self.bce = nn.BCEWithLogitsLoss()

    def forward(self, logits: torch.Tensor, target: torch.Tensor) -> torch.Tensor:
        bce = self.bce(logits, target)
        probs = torch.sigmoid(logits)
        inter = (probs * target).sum(dim=(2, 3))
        union = probs.sum(dim=(2, 3)) + target.sum(dim=(2, 3)) + 1e-6
        dice = 1.0 - ((2.0 * inter + 1e-6) / union).mean()
        return 0.5 * bce + 0.5 * dice


def train(args):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    dataset = XBDDataset(args.data_dir, crop_size=args.image_size)
    if len(dataset) == 0:
        raise SystemExit(f"No *_pre_disaster.png files found under {args.data_dir}/images")
    loader = DataLoader(dataset, batch_size=args.batch_size, shuffle=True, num_workers=2)

    model = SiameseResNet34UNet(pretrained=True).to(device)
    loc_loss_fn = DiceBCELoss()
    # Up-weight rare minor/major/destroyed classes per xBD imbalance
    class_weights = torch.tensor([0.2, 1.0, 2.5, 2.2, 2.0], device=device)
    dmg_loss_fn = nn.CrossEntropyLoss(weight=class_weights)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    history = []

    for epoch in range(1, args.epochs + 1):
        model.train()
        running = 0.0
        for pre, post, loc_t, dmg_t in loader:
            pre, post = pre.to(device), post.to(device)
            loc_t, dmg_t = loc_t.to(device), dmg_t.to(device)
            optimizer.zero_grad()
            loc_logits, dmg_logits = model(pre, post)
            loss = loc_loss_fn(loc_logits, loc_t) + 1.5 * dmg_loss_fn(dmg_logits, dmg_t)
            loss.backward()
            optimizer.step()
            running += loss.item()
        avg_loss = running / max(1, len(loader))
        history.append({"epoch": epoch, "train_loss": round(avg_loss, 4)})
        print(f"Epoch {epoch}/{args.epochs} — train_loss={avg_loss:.4f}")

    ckpt_path = out_dir / "siamese_resnet34_best.pt"
    torch.save(model.state_dict(), ckpt_path)
    (out_dir / "training_history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")
    print(f"Saved checkpoint to {ckpt_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--out-dir", default="checkpoints")
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--image-size", type=int, default=512)
    parser.add_argument("--lr", type=float, default=3e-4)
    train(parser.parse_args())
