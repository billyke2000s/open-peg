/* angr fallback, entry 004aae20.
 * Its instruction shape matches Deluxe 004ab780 after address normalization.
 * The TrophyScreen::SyncPageNum label is a cross-version candidate only.
 */
typedef struct struct_11 {
    struct struct_0 *field_0;
    char padding_4[136];
    struct struct_3 *field_8c;
    char padding_90[4];
    struct struct_12 *field_94;
    struct struct_13 *field_98;
    char padding_9c[4];
    int field_a0;
    char padding_a4[8];
    unsigned int field_ac;
    unsigned int field_b0;
    char padding_b4[8];
    struct struct_14 *field_bc;
    struct struct_9 *field_c0;
    struct struct_10 *field_c4;
    char field_c8;
    char field_c9;
    char field_ca;
    char padding_cb[1];
    unsigned int field_cc;
} struct_11;

typedef struct struct_15 {
    char padding_0[8];
    int field_8;
    char padding_c[84];
    char field_60;
    char padding_61[27];
    char *field_7c;
    unsigned int field_80;
} struct_15;

typedef struct struct_4 {
    char padding_0[124];
    struct struct_5 *field_7c;
    char padding_80[20];
    struct struct_6 *field_94;
} struct_4;

typedef struct struct_9 {
    struct struct_7 *field_0;
    char padding_4[32];
    unsigned int field_24;
    unsigned int field_28;
} struct_9;

typedef struct struct_3 {
    char padding_0[2168];
    struct struct_2 *field_878;
} struct_3;

typedef struct struct_2 {
    char padding_0[256];
    unsigned int field_100;
} struct_2;

typedef struct struct_10 {
    char padding_0[8];
    int field_8;
    char padding_c[84];
    char field_60;
    char padding_61[27];
    char *field_7c;
    unsigned int field_80;
} struct_10;

typedef struct struct_18 {
    struct struct_16 *field_0;
    char padding_4[32];
    unsigned int field_24;
    int field_28;
} struct_18;

typedef struct struct_0 {
    char padding_0[68];
    struct struct_1 *field_44;
} struct_0;

typedef struct struct_12 {
    char padding_0[12];
    unsigned int field_c;
    unsigned int field_10;
} struct_12;

typedef struct struct_13 {
    char padding_0[88];
    unsigned int field_58;
    unsigned int field_5c;
} struct_13;

typedef struct struct_14 {
    struct struct_4 *field_0;
} struct_14;

typedef struct struct_5 {
    unsigned int field_0;
} struct_5;

typedef struct struct_6 {
    unsigned int field_0;
} struct_6;

typedef struct struct_7 {
    char padding_0[120];
    struct struct_8 *field_78;
} struct_7;

typedef struct struct_16 {
    char padding_0[120];
    struct struct_17 *field_78;
} struct_16;

typedef struct struct_1 {
    unsigned int field_0;
} struct_1;

typedef struct struct_8 {
    unsigned int field_0;
} struct_8;

typedef struct struct_17 {
    unsigned int field_0;
} struct_17;

extern unsigned int g_5c5026;
extern int g_654338;

void TrophyScreen_SyncPageNum_candidate(struct_11 *a0)
{
    unsigned long v31;  // ldt
    unsigned long v32;  // gdt
    int v41;  // eax
    unsigned int v42;  // edx
    struct_11 *cur;  // esi
    unsigned int ptr8[24];  // ecx
    struct_15 *ptr9;  // ebx
    int idx7;  // edx
    struct_4 **v47;  // ecx
    struct_3 *idx9;  // eax
    struct_15 *v49;  // ebx
    unsigned int v50;  // eax
    unsigned short v33;  // fs
    int node;  // ebx
    struct_11 *iter;  // esi
    struct_10 *ptr;  // edi, Other Possible Types: struct_15 *
    int v54;  // ecx
    int v55;  // edx
    int v56;  // ecx
    int v57;  // edx
    char *v58;  // eax
    int v59;  // ebx
    int v60;  // ecx
    unsigned long v34;  // 4145
    int v61;  // edx
    int v62;  // edi
    int v63;  // edx
    struct_18 *ptr5;  // esi
    unsigned int v66;  // eax
    int v67;  // ebx
    int k;  // edi
    int v70;  // edi
    unsigned long v35;  // 4168
    unsigned int v71;  // ebx
    int v72;  // ebx
    int v73;  // ebx
    unsigned int v74;  // 4118
    int v75;  // ebx
    int v76;  // ecx
    int v77;  // edx
    int flag3;  // eax
    int v79;  // ebx
    struct_18 *v80;  // ebx
    struct_11 *p;  // edi
    int v81;  // ecx
    int v82;  // edx
    char *v83;  // eax
    int v84;  // ecx
    int v85;  // edx
    char *v86;  // eax
    int v87;  // ecx
    int v88;  // edx
    int v89;  // eax
    int v90;  // eax
    unsigned int v37;  // eax
    unsigned int v91;  // edx
    unsigned int v92;  // eax
    unsigned long v93;  // 4120
    unsigned int v38;  // edi
    unsigned int v39;  // esi
    unsigned int v40;  // ebx
    char *v0;  // [bp-0x17c]
    char v1;  // [bp-0x10c]
    char v2;  // [bp-0xfc]
    char v3;  // [bp-0x94]
    char v4;  // [bp-0x84]
    unsigned int v5;  // [bp-0x80]
    unsigned int v6;  // [bp-0x7c]
    unsigned int v7;  // [bp-0x78]
    unsigned int v8;  // [bp-0x70]
    struct_11 *ptr10;  // [bp-0x6c], Other Possible Types: unsigned int
    int v10;  // [bp-0x68]
    struct_10 *addr;  // [bp-0x64], Other Possible Types: unsigned int [24]
    int v12;  // [bp-0x60], Other Possible Types: unsigned int
    struct_18 *v13;  // [bp-0x5c]
    int ptr7;  // [bp-0x58]
    char v15;  // [bp-0x52]
    char flag2;  // [bp-0x51]
    struct_11 *v17;  // [bp-0x50]
    char v18;  // [bp-0x4c]
    int v19;  // [bp-0x48]
    unsigned int v20;  // [bp-0x34]
    char v21;  // [bp-0x30]
    int v22;  // [bp-0x2c]
    char choice;  // [bp-0x2c]
    unsigned int flag;  // [bp-0x1c]
    unsigned int v25;  // [bp-0x18]
    unsigned int v26;  // [bp-0x18]
    unsigned int v27;  // [bp-0x10]
    unsigned int v28;  // [bp-0xc]
    char v29;  // [bp-0x8], Other Possible Types: unsigned int

    v29 = 4294967295;
    v28 = &g_5c5026;
    v34 = _ccall(v31, v32, (unsigned int)v33, 0);
    v27 = *((int *)v34);
    v35 = _ccall(v31, v32, (unsigned int)v33, 0);
    *((unsigned int **)v35) = &v27;
    p = a0;
    v17 = p;
    p->field_0->field_44(v37, v38, v39, v40);
    if (!p->field_94->field_c)
    {
        v41 = 0;
    }
    else
    {
        v42 = 1374389535 * (p->field_94->field_10 - p->field_94->field_c) >> 37;
        v41 = (v42 >> 31) + v42;
    }
    if (p->field_a0 < 0)
    {
        p->field_a0 = v41 - 1;
    }
    else if (p->field_a0 >= v41)
    {
        p->field_a0 = 0;
    }
    p->field_ac = 0;
    p->field_b0 = 0;
    ptr7 = 0;
    addr = sub_43d810(p->field_a0);
    p->field_98 = addr;
    cur = &p->field_c0;
    do
    {
        ptr8 = addr;
        ptr9 = NULL;
        if (ptr8)
        {
            idx7 = ptr7;
            if (idx7 < (!ptr8[22] ? ptr8[23] - ptr8[22] >> 2 : 0))
            {
                if (!ptr8[22] || idx7 >= ptr8[23] - ptr8[22] >> 2)
                {
                    sub_59c6db();
                    ptr8 = addr;
                    idx7 = ptr7;
                }
                ptr9 = *((int *)(ptr8[22] + idx7 * 4));
            }
        }
        v47 = *((int *)&cur->padding_4[0]);
        cur->padding_4[5] = 0;
        cur->padding_4[6] = 0;
        cur->padding_4[4] = 0;
        cur->field_0 = NULL;
        *((unsigned int *)&cur->padding_4[8]) = 0;
        *((struct_15 **)&cur->padding_4[0]) = ptr9;
        *(v47)->field_7c(0);
        if (ptr9)
        {
            cur->padding_4[6] = ptr9->field_60;
            if (ptr9->field_60)
            {
                p->field_ac = sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp907,181", 100);
                ptr9->field_60 = 0;
            }
            idx9 = p->field_8c;
            if (idx9->field_878)
            {
                v49 = &ptr9->field_8;
                v8 = idx9->field_878->field_100;
                v50 = sub_40c7a0(&v4, v49);
                ptr10 = v50;
                if (!*((int *)v50) || *((int *)v50) != &idx9->field_878->padding_0[252])
                {
                    sub_59c6db();
                    v50 = ptr10;
                }
                cur->padding_4[5] = *((int *)(v50 + 4)) != v8;
                p = v17;
                *((unsigned int *)&cur->padding_4[8]) = sub_40d010(*((int *)&v49->padding_0[0]));
            }
        }
        cur = &cur->padding_4[16];
        ptr7 += 1;
    } while (ptr7 < 5);
    node = 0;
    iter = &p->field_bc;
    ptr7 = 0;
    ptr10 = iter;
    do
    {
        ptr = *((int *)&iter->padding_4[4]);
        addr = ptr;
        v15 = sub_49b8a0(node);
        if (ptr && ptr->field_7c)
        {
            v54 = ptr->field_80 - ptr->field_7c;
            v55 = (-1840700269 * v54 >> 32) + v54 >> 4;
            if ((v55 >> 31) + v55)
            {
                flag2 = 0;
                if (!ptr->field_7c || (v56 = (int)(ptr->field_80 - ptr->field_7c), v57 = (int)(-1840700269 * v56 >> 32) + v56 >> 4, !((int)(-1840700269 * v56 >> 32) + v56 >> 4 >> 31) + ((int)(-1840700269 * v56 >> 32) + v56 >> 4)))
                    sub_59c6db();
                v58 = ptr->field_7c;
                v59 = (*((int *)&v58[24]) < 16 ? v58 + 4 : *((int *)&v58[4]));
                if (!(!(char)sub_4fab20(v59, "rand", 10000000) && sub_59c83d(v59, "pick")))
                {
                    v83 = ptr->field_7c;
                    if (v83)
                    {
                        v84 = ptr->field_80 - v83;
                        v85 = (unsigned int)(2454267027 * v84 >> 32) + v84 >> 4;
                        v83 = (v85 >> 31) + v85;
                    }
                    sub_508160(&v18, "Rand%d", v83);
                    v29 = 0;
                    v80 = sub_4573a0(&v18, &flag2, 0);
                    if (!v80)
                    {
                        v86 = ptr->field_7c;
                        if (v86)
                        {
                            v87 = ptr->field_80 - v86;
                            v88 = (unsigned int)(2454267027 * v87 >> 32) + v87 >> 4;
                            v86 = (v88 >> 31) + v88;
                        }
                        switch (v86)
                        {
                        case 1:
                            v89 = 0;
                            goto LABEL_4ab503;
                        case 2:
                            v89 = 1;
                            goto LABEL_4ab503;
                        case 3:
                            v89 = 2;
                            goto LABEL_4ab503;
                        case 4:
                            v89 = 3;
                            goto LABEL_4ab503;
                        case 5:
                            v89 = 4;
                            goto LABEL_4ab503;
                        case 6:
                            v89 = 5;
                            goto LABEL_4ab503;
                        case 10:
                            v89 = 6;
                            goto LABEL_4ab503;
                        }
LABEL_4ab503:
                        v90 = sub_4d7260(&v1, v89);
                        v13 = sub_529750(g_654338, v90);
                        v80 = v13;
                        sub_45c160(&v18, v80, 1);
                    }
                    v29 = 4294967295;
                    if (v20 >= 16)
                        sub_59b4cd(v19);
                }
                else if (ptr->field_7c && !((v60 = (int)(ptr->field_80 - ptr->field_7c), v61 = (int)(-1840700269 * v60 >> 32) + v60 >> 4, ((int)(-1840700269 * v60 >> 32) + v60 >> 4 >> 31) + ((int)(-1840700269 * v60 >> 32) + v60 >> 4) != 3)))
                {
                    sub_508160(&v21, "Trophy%d", ptr->field_8);
                    v29 = 1;
                    v13 = sub_4573a0(&v21, &flag2, 0);
                    if (!v13)
                    {
                        if (!ptr->field_7c)
                        {
                            v12 = 0;
                        }
                        else
                        {
                            v62 = ptr->field_80 - ptr->field_7c;
                            v63 = (-1840700269 * v62 >> 32) + v62 >> 4;
                            v12 = (v63 >> 31) + v63;
                        }
                        v8 = sub_59bb29(108);
                        v29 = 2;
                        ptr5 = (!v8 ? 0 : sub_4e2ee0());
                        v29 = 1;
                        v13 = ptr5;
                        v66 = sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp908,237", 200, sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp909,237", 177));
                        ptr5->field_0->field_78(v66);
                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp911,238", 5);
                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp910,238", 60);
                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp913,239", 5);
                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp912,239", 60);
                        v67 = ptr5->field_28;
                        v6 = ptr5->field_24;
                        sub_4dc570(ptr5);
                        v29 = 3;
                        sub_4cbcb0(0);
                        k = 0;
                        if (v67 > 0)
                        {
                            do
                            {
                                v10 = k * sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp915,247", 1);
                                sub_4c12b0(sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp914,247", 96) + v10);
                                sub_4cbc30(&v3);
                                sub_4d67d0(0, k, ptr5->field_24, 1);
                                k += 1;
                            } while (k < v67);
                        }
                        v5 = v6 / 2;
                        v70 = v5 - sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp916,250", -2);
                        v71 = v67 / 2;
                        v7 = v71 - sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp917,251", 2);
                        v8 = sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp918,252", 30);
                        v72 = v12;
                        v73 = v72 - 1;
                        v10 = sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp919,253", 10) + v71;
                        v74 = _ccall(8, 3, v72, 4294967295, 0);
                        if (!((char)v74))
                        {
                            do
                            {
                                v75 = v73;
                                if (!addr->field_7c || (v76 = (int)(addr->field_80 - addr->field_7c), v77 = (int)(-1840700269 * v76 >> 32) + v76 >> 4, v75 >= ((int)(-1840700269 * v76 >> 32) + v76 >> 4 >> 31) + ((int)(-1840700269 * v76 >> 32) + v76 >> 4)))
                                    sub_59c6db();
                                v12 = sub_4aaca0(&addr->field_7c[28 * v75]);
                                flag3 = v75;
                                if (flag3)
                                {
                                    if (flag3 != 1)
                                    {
                                        if (flag3 - 1 != 1)
                                            continue;
                                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp921,261", 0, v10, v70);
                                        v0 = &v2;
                                        goto LABEL_4ab396;
                                    }
                                    else
                                    {
                                        sub_522bf0(0, "SEXY_SEXYMODVALc:\\gamesrc\\cpp\\thunderballextreme\\TrophyScreen.cpp920,260", -1, v10, v70);
                                    }
                                }
                                v0 = &v2;
LABEL_4ab396:
                                sub_496d20(v0);
                            } while ((v79 = (int)(v75 - 1), v73 = (int)(v75 - 1), v75 - 1 >= 0));
                        }
                        sub_45c160(&v21, ptr5, 1);
                        v29 = 1;
                        sub_4dc650(&v21, ptr5, 1);
                        iter = ptr10;
                        ptr = addr;
                    }
                    v29 = 4294967295;
                    if (v25 >= 16)
                        sub_59b4cd(v22);
                    v80 = v13;
                    v26 = 15;
                    flag = 0;
                    choice = 0;
                }
                else
                {
                    if (!ptr->field_7c || (v81 = (int)(ptr->field_80 - ptr->field_7c), v82 = (int)(-1840700269 * v81 >> 32) + v81 >> 4, !((int)(-1840700269 * v81 >> 32) + v81 >> 4 >> 31) + ((int)(-1840700269 * v81 >> 32) + v81 >> 4)))
                        sub_59c6db();
                    v13 = sub_4aaca0(ptr->field_7c);
                    v80 = v13;
                }
                *((struct_18 **)&iter->padding_4[0]) = v80;
                node = ptr7;
            }
        }
        v91 = _INSERT(v55, 0, ptr);
        v92 = _INSERT((*((int *)(*((int *)&iter->field_0->padding_0[0]) + 124)))(v91), 0, !v15);
        (*((int *)(*((int *)&iter->field_0->padding_0[0]) + 148)))(v92);
        node += 1;
        iter = &iter->padding_4[16];
        ptr7 = node;
        ptr10 = iter;
    } while (node < 5);
    sub_496cf0();
    v93 = _ccall(v31, v32, (unsigned int)v33, 0);
    *((unsigned int *)v93) = v27;
    return;
}
