"""Siamese ResNet34 U-Net for xBD (xView2) building localization and damage classification."""
from typing import Tuple
import torch
import torch.nn as nn
import torchvision.models as models


class DecoderBlock(nn.Module):
    def __init__(self, in_ch: int, skip_ch: int, out_ch: int):
        super().__init__()
        self.up = nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False)
        self.conv = nn.Sequential(
            nn.Conv2d(in_ch + skip_ch, out_ch, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_ch),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_ch, out_ch, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_ch),
            nn.ReLU(inplace=True),
        )

    def forward(self, x: torch.Tensor, skip: torch.Tensor) -> torch.Tensor:
        x = self.up(x)
        if x.shape[-2:] != skip.shape[-2:]:
            x = nn.functional.interpolate(x, size=skip.shape[-2:], mode="bilinear", align_corners=False)
        return self.conv(torch.cat([x, skip], dim=1))


class ResNet34Encoder(nn.Module):
    def __init__(self, pretrained: bool = True):
        super().__init__()
        weights = models.ResNet34_Weights.DEFAULT if pretrained else None
        net = models.resnet34(weights=weights)
        self.stem = nn.Sequential(net.conv1, net.bn1, net.relu)
        self.pool = net.maxpool
        self.layer1 = net.layer1  # 64
        self.layer2 = net.layer2  # 128
        self.layer3 = net.layer3  # 256
        self.layer4 = net.layer4  # 512

    def forward(self, x: torch.Tensor):
        c1 = self.stem(x)
        c2 = self.layer1(self.pool(c1))
        c3 = self.layer2(c2)
        c4 = self.layer3(c3)
        c5 = self.layer4(c4)
        return c1, c2, c3, c4, c5


class SiameseResNet34UNet(nn.Module):
    """Shared ResNet34 encoder comparing pre/post satellite pairs.

    Outputs:
      loc_logits: (B, 1, H, W) building footprint segmentation
      dmg_logits: (B, 5, H, W) background + 4 damage classes
                  [0=bg, 1=no-damage, 2=minor, 3=major, 4=destroyed]
    """

    def __init__(self, num_damage_classes: int = 5, pretrained: bool = True):
        super().__init__()
        self.encoder = ResNet34Encoder(pretrained=pretrained)

        # Localization decoder (pre-disaster features only)
        self.loc_d4 = DecoderBlock(512, 256, 256)
        self.loc_d3 = DecoderBlock(256, 128, 128)
        self.loc_d2 = DecoderBlock(128, 64, 64)
        self.loc_d1 = DecoderBlock(64, 64, 32)
        self.loc_head = nn.Sequential(
            nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
            nn.Conv2d(32, 16, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(16, 1, kernel_size=1),
        )

        # Siamese damage decoder (concatenated pre, post, and |post - pre|)
        self.dmg_d4 = DecoderBlock(512 * 3, 256 * 3, 256)
        self.dmg_d3 = DecoderBlock(256, 128 * 3, 128)
        self.dmg_d2 = DecoderBlock(128, 64 * 3, 64)
        self.dmg_d1 = DecoderBlock(64, 64 * 3, 32)
        self.dmg_head = nn.Sequential(
            nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
            nn.Conv2d(32, 32, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(32, num_damage_classes, kernel_size=1),
        )

    @staticmethod
    def _fuse(pre: torch.Tensor, post: torch.Tensor) -> torch.Tensor:
        return torch.cat([pre, post, torch.abs(post - pre)], dim=1)

    def forward(
        self, pre: torch.Tensor, post: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        p1, p2, p3, p4, p5 = self.encoder(pre)
        q1, q2, q3, q4, q5 = self.encoder(post)

        loc = self.loc_d4(p5, p4)
        loc = self.loc_d3(loc, p3)
        loc = self.loc_d2(loc, p2)
        loc = self.loc_d1(loc, p1)
        loc_logits = self.loc_head(loc)

        dmg = self.dmg_d4(self._fuse(p5, q5), self._fuse(p4, q4))
        dmg = self.dmg_d3(dmg, self._fuse(p3, q3))
        dmg = self.dmg_d2(dmg, self._fuse(p2, q2))
        dmg = self.dmg_d1(dmg, self._fuse(p1, q1))
        dmg_logits = self.dmg_head(dmg)

        return loc_logits, dmg_logits
