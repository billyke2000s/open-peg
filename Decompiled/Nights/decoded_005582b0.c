/* Independent reconstruction of Nights 005582b0, not a general UTF-8 decoder.
   The native routine permits historical five-byte sequences and truncates
   the result to a 16-bit output. Only nonnegative lengths are supported. */
#ifdef _WIN32
__declspec(dllexport)
#endif
int nights_read_unit(const unsigned char **cursor,int available,unsigned short *out) {
    if (available <= 0) return 0;
    const unsigned char *s=*cursor;
    unsigned value=s[0], count=1, minimum=0;
    if (value>=128) {
        if (value<192 || value>=252) return 0;
        if (value<224) { count=2; minimum=128; value &= 31; }
        else if (value<240) { count=3; minimum=2048; value &= 15; }
        else if (value<248) { count=4; minimum=65536; value &= 7; }
        else { count=5; minimum=2097152; value &= 3; }
        if (count>(unsigned)available) return 0;
        for (unsigned i=1;i<count;i++) {
            if ((s[i]&192)!=128) return 0;
            value=(value<<6)|(s[i]&63);
        }
        if (value<minimum) return 0;
    }
    if ((value>=0xd800 && value<=0xdfff) || value==0xfffe || value==0xffff) return 0;
    *out=(unsigned short)value;
    *cursor=s+count;
    return (int)count;
}

#ifdef UNIT_TEST_DLL
int _DllMainCRTStartup(void *module,unsigned reason,void *context){return 1;}
#endif
