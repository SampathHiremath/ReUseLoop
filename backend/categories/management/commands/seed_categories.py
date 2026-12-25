"""Idempotent management command to seed the 12 core ReUseLoop categories."""

from django.core.management.base import BaseCommand

from categories.models import ResourceCategory

SEED_CATEGORIES = [
    {
        "name": "Electronics and Computer Components",
        "description": "Laptops, monitors, keyboards, cables, microcontrollers, and spare hardware.",
        "icon_name": "Cpu",
        "display_order": 1,
    },
    {
        "name": "Furniture and Office Equipment",
        "description": "Desks, chairs, filing cabinets, whiteboards, and workstation setups.",
        "icon_name": "Armchair",
        "display_order": 2,
    },
    {
        "name": "Books and Educational Materials",
        "description": "Textbooks, reference manuals, notebooks, stationery, and teaching aids.",
        "icon_name": "BookOpen",
        "display_order": 3,
    },
    {
        "name": "Construction Materials",
        "description": "Surplus tiles, bricks, pipes, cement bags, fixtures, and building hardware.",
        "icon_name": "HardHat",
        "display_order": 4,
    },
    {
        "name": "Industrial Equipment",
        "description": "Motors, racks, conveyors, surplus industrial spares, and plant gear.",
        "icon_name": "Factory",
        "display_order": 5,
    },
    {
        "name": "Laboratory Equipment",
        "description": "Glassware, scopes, power supplies, testing rigs, and lab benches.",
        "icon_name": "FlaskConical",
        "display_order": 6,
    },
    {
        "name": "Tools and Machinery",
        "description": "Hand tools, power drills, saws, soldering stations, and workshop machines.",
        "icon_name": "Wrench",
        "display_order": 7,
    },
    {
        "name": "Packaging Materials",
        "description": "Cardboard boxes, pallets, crates, bubble wrap, and shipping supplies.",
        "icon_name": "Package",
        "display_order": 8,
    },
    {
        "name": "Wood and Raw Materials",
        "description": "Timber offcuts, plywood boards, scrap metal, fabrics, and acrylic sheets.",
        "icon_name": "TreePine",
        "display_order": 9,
    },
    {
        "name": "Household Items",
        "description": "Appliances, storage containers, lighting, kitchenware, and home essentials.",
        "icon_name": "Home",
        "display_order": 10,
    },
    {
        "name": "Sports Equipment",
        "description": "Balls, nets, gym weights, rackets, mats, and outdoor gear.",
        "icon_name": "Dumbbell",
        "display_order": 11,
    },
    {
        "name": "Other Reusable Resources",
        "description": "Event supplies, displays, signage, and any other reusable materials.",
        "icon_name": "Recycle",
        "display_order": 12,
    },
]


class Command(BaseCommand):
    help = "Create or update the 12 standard ReUseLoop resource categories."

    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0
        for item in SEED_CATEGORIES:
            _, created = ResourceCategory.objects.update_or_create(
                name=item["name"],
                defaults={
                    "description": item["description"],
                    "icon_name": item["icon_name"],
                    "display_order": item["display_order"],
                    "is_active": True,
                },
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded categories successfully: {created_count} created, {updated_count} updated."
            )
        )
